import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { DEFAULT_ADJUSTMENTS, STUDIO_TEMPLATES } from '../data/templates';
import { FREE_TIER_LIMITS } from '../config/plans';
import {
  canConsumeExport,
  clampNormalized,
  getExportDimensions,
  sanitizeFilename,
} from '../utils/canvasMath';
import {
  findHitLayer,
  generateCompactPreviewUrl,
  generateThumbnailDataUrl,
  loadImageCached,
  renderThumbnailToCanvas,
  type LayerBounds,
} from '../utils/canvasRenderer';
import type {
  AspectRatio,
  CanvasLayer,
  EditorFont,
  ShapeKind,
  ShapeLayer,
  TextLayer,
  ThumbnailProject,
  UsageState,
} from '../types';

interface EditorViewProps {
  project: ThumbnailProject;
  usage: UsageState;
  onSaveProject: (project: ThumbnailProject) => void;
  onExportConsumed: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

type InspectorTab = 'text' | 'shapes' | 'background' | 'adjust';

const FONTS: EditorFont[] = [
  'Anton',
  'Bricolage Grotesque',
  'Oswald',
  'Plus Jakarta Sans',
  'Playfair Display',
  'JetBrains Mono',
];

const GRADIENT_PRESETS: Array<{ name: string; start: string; end: string }> = [
  { name: 'Violet Blue', start: '#4C1D95', end: '#1D4ED8' },
  { name: 'Midnight Indigo', start: '#0F172A', end: '#312E81' },
  { name: 'Obsidian Berry', start: '#18181B', end: '#701A75' },
  { name: 'Electric Slate', start: '#0C4A6E', end: '#4338CA' },
];

export function EditorView({
  project: initialProject,
  usage,
  onSaveProject,
  onExportConsumed,
  onNotify,
}: EditorViewProps) {
  const [draft, setDraft] = useState<ThumbnailProject>(initialProject);
  const [history, setHistory] = useState<ThumbnailProject[]>([initialProject]);
  const [histIndex, setHistIndex] = useState(0);

  const [tab, setTab] = useState<InspectorTab>('text');
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const headline = initialProject.layers.find(
      (l): l is TextLayer => l.kind === 'text' && l.id.startsWith('tx_head')
    );
    return (
      headline?.id ??
      initialProject.layers.find((l) => l.kind === 'text')?.id ??
      initialProject.layers[0]?.id ??
      null
    );
  });
  const [bgImg, setBgImg] = useState<HTMLImageElement | null>(null);
  const [jpgQuality, setJpgQuality] = useState(92);
  const [exporting, setExporting] = useState<'png' | 'jpeg' | null>(null);
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boundsRef = useRef<LayerBounds[]>([]);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const [snapState, setSnapState] = useState({ x: false, y: false });
  const uploadRef = useRef<HTMLInputElement | null>(null);

  // Reset editor draft when a different project is opened
  useEffect(() => {
    setDraft(initialProject);
    setHistory([initialProject]);
    setHistIndex(0);
    const headline = initialProject.layers.find(
      (l): l is TextLayer => l.kind === 'text' && l.id.startsWith('tx_head')
    );
    setSelectedId(
      headline?.id ??
        initialProject.layers.find((l) => l.kind === 'text')?.id ??
        initialProject.layers[0]?.id ??
        null
    );
  }, [initialProject.id]);

  // Load background image whenever URL changes
  useEffect(() => {
    let alive = true;
    if (draft.backgroundMode === 'image' && draft.backgroundUrl) {
      loadImageCached(draft.backgroundUrl).then((img) => {
        if (alive) setBgImg(img);
      });
    } else {
      setBgImg(null);
    }
    return () => {
      alive = false;
    };
  }, [draft.backgroundMode, draft.backgroundUrl]);

  // Render live canvas preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = () => {
      boundsRef.current = renderThumbnailToCanvas(canvas, draft, {
        selectedLayerId: selectedId,
        showGuides: true,
        snapX: snapState.x,
        snapY: snapState.y,
        backgroundImage: bgImg,
      });
    };
    draw();
    // Re-draw once web fonts finish loading so custom display faces render crisply
    if (document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }
  }, [draft, selectedId, bgImg, snapState]);

  const commitDraft = (next: ThumbnailProject, pushHistory = true) => {
    const stamped = { ...next, updatedAt: Date.now() };
    setDraft(stamped);
    if (pushHistory) {
      setHistory((prev) => {
        const sliced = prev.slice(0, histIndex + 1);
        return [...sliced, stamped].slice(-25);
      });
      setHistIndex((i) => Math.min(24, i + 1));
    }
  };

  const handleUndo = () => {
    if (histIndex <= 0) return;
    const nextIdx = histIndex - 1;
    setHistIndex(nextIdx);
    setDraft(history[nextIdx]);
  };

  const handleRedo = () => {
    if (histIndex >= history.length - 1) return;
    const nextIdx = histIndex + 1;
    setHistIndex(nextIdx);
    setDraft(history[nextIdx]);
  };

  const selectedLayer = draft.layers.find((l) => l.id === selectedId) ?? null;

  const updateLayer = (id: string, patch: Partial<CanvasLayer>, pushHistory = false) => {
    commitDraft(
      {
        ...draft,
        layers: draft.layers.map((l) =>
          l.id === id ? ({ ...l, ...patch } as CanvasLayer) : l
        ),
      },
      pushHistory
    );
  };

  const addTextLayer = () => {
    const newLayer: TextLayer = {
      id: `tx_${Date.now()}`,
      kind: 'text',
      text: 'NEW HEADLINE',
      x: 0.5,
      y: 0.48,
      fontFamily: 'Anton',
      fontSize: 92,
      color: '#FFFFFF',
      strokeColor: '#09090F',
      strokeWidth: 8,
      shadow: true,
      align: 'center',
      bold: true,
      italic: false,
      uppercase: true,
      rotation: 0,
      bgFill: '',
    };
    commitDraft({ ...draft, layers: [...draft.layers, newLayer] });
    setSelectedId(newLayer.id);
    setTab('text');
  };

  const addShapeLayer = (shapeType: ShapeKind) => {
    const base: ShapeLayer = {
      id: `sh_${Date.now()}`,
      kind: 'shape',
      shapeType,
      x: shapeType === 'gradient-band' ? 0.34 : 0.5,
      y: 0.5,
      w: shapeType === 'gradient-band' ? 0.68 : shapeType === 'circle' ? 0.22 : shapeType === 'arrow' ? 0.2 : 0.32,
      h: shapeType === 'gradient-band' ? 1.0 : shapeType === 'pill' ? 0.1 : shapeType === 'circle' ? 0.36 : 0.16,
      color: shapeType === 'gradient-band' ? '#07070D' : '#7C3AED',
      opacity: shapeType === 'gradient-band' ? 0.72 : 0.92,
      borderColor: '#A78BFA',
      borderWidth: 0,
      rotation: 0,
      radius: shapeType === 'pill' ? 999 : 18,
    };
    // Insert scrims behind text; other shapes above background
    const layers =
      shapeType === 'gradient-band' ? [base, ...draft.layers] : [...draft.layers, base];
    commitDraft({ ...draft, layers });
    setSelectedId(base.id);
    setTab('shapes');
  };

  const duplicateSelected = () => {
    if (!selectedLayer) return;
    const copy: CanvasLayer = {
      ...selectedLayer,
      id: `${selectedLayer.kind}_${Date.now()}`,
      x: clampNormalized(selectedLayer.x + 0.04),
      y: clampNormalized(selectedLayer.y + 0.04),
    };
    commitDraft({ ...draft, layers: [...draft.layers, copy] });
    setSelectedId(copy.id);
  };

  const deleteSelected = () => {
    if (!selectedLayer) return;
    const nextLayers = draft.layers.filter((l) => l.id !== selectedLayer.id);
    commitDraft({ ...draft, layers: nextLayers });
    setSelectedId(nextLayers[nextLayers.length - 1]?.id ?? null);
  };

  const moveSelectedOrder = (dir: 'up' | 'down') => {
    if (!selectedLayer) return;
    const idx = draft.layers.findIndex((l) => l.id === selectedLayer.id);
    if (idx < 0) return;
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= draft.layers.length) return;
    const next = [...draft.layers];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    commitDraft({ ...draft, layers: next });
  };

  // Pointer drag-and-drop directly on canvas
  const getCanvasPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const { width: W, height: H } = getExportDimensions(draft.aspectRatio);
    return {
      px: ((e.clientX - rect.left) / rect.width) * W,
      py: ((e.clientY - rect.top) / rect.height) * H,
      W,
      H,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const { px, py } = getCanvasPoint(e);
    const hitId = findHitLayer(boundsRef.current, px, py, draft.layers);
    setSelectedId(hitId);
    if (!hitId) return;
    const layer = draft.layers.find((l) => l.id === hitId);
    if (!layer) return;
    setTab(layer.kind === 'text' ? 'text' : 'shapes');
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      id: hitId,
      startX: px,
      startY: py,
      origX: layer.x,
      origY: layer.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { px, py, W, H } = getCanvasPoint(e);
    let nx = clampNormalized(drag.origX + (px - drag.startX) / W, 0.01);
    let ny = clampNormalized(drag.origY + (py - drag.startY) / H, 0.01);
    const snapX = Math.abs(nx - 0.5) < 0.015;
    const snapY = Math.abs(ny - 0.5) < 0.015;
    if (snapX) nx = 0.5;
    if (snapY) ny = 0.5;
    setSnapState({ x: snapX, y: snapY });
    drag.moved = true;
    setDraft((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === drag.id ? { ...l, x: nx, y: ny } : l)),
    }));
  };

  const handlePointerUp = () => {
    if (dragRef.current?.moved) {
      commitDraft(draft, true);
    }
    dragRef.current = null;
    setSnapState({ x: false, y: false });
  };

  const handleBgUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onNotify('Upload a PNG, JPEG, or WebP image file.', 'error');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      onNotify('Background image must be smaller than 6 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        commitDraft({
          ...draft,
          backgroundMode: 'image',
          backgroundUrl: reader.result,
        });
        onNotify('Custom background image loaded.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const previewDataUrl = await generateCompactPreviewUrl(draft);
      const saved = { ...draft, previewDataUrl, updatedAt: Date.now() };
      onSaveProject(saved);
      onNotify('Project saved to Recent Projects.');
    } catch {
      onSaveProject({ ...draft, updatedAt: Date.now() });
      onNotify('Project saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format: 'png' | 'jpeg') => {
    if (!canConsumeExport(usage, FREE_TIER_LIMITS.exportsPerMonth)) {
      onNotify(
        `Monthly Free demo export limit reached (${FREE_TIER_LIMITS.exportsPerMonth}/${FREE_TIER_LIMITS.exportsPerMonth}). Open Pricing to reset the local counter.`,
        'error'
      );
      return;
    }
    setExporting(format);
    try {
      const dataUrl = await generateThumbnailDataUrl(
        draft,
        format === 'png' ? 'image/png' : 'image/jpeg',
        format === 'jpeg' ? jpgQuality / 100 : 1
      );
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${sanitizeFilename(draft.title)}-${draft.aspectRatio.replace(':', 'x')}.${format === 'jpeg' ? 'jpg' : 'png'}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      onExportConsumed();
      onNotify(`Exported ${format.toUpperCase()} (${getExportDimensions(draft.aspectRatio).width}×${getExportDimensions(draft.aspectRatio).height}).`);
    } catch {
      onNotify('Failed to export thumbnail image. Check that background images are loaded.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const dims = getExportDimensions(draft.aspectRatio);
  const ratioClass =
    draft.aspectRatio === '9:16'
      ? 'max-h-[62vh] aspect-[9/16]'
      : draft.aspectRatio === '1:1'
        ? 'max-h-[60vh] aspect-square'
        : 'w-full aspect-video';

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 animate-fade-up">
      {/* Compact Editor Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#202033] bg-[#10101B] p-3 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <input
            type="text"
            aria-label="Project title"
            value={draft.title}
            onChange={(e) => commitDraft({ ...draft, title: e.target.value }, false)}
            className="min-w-0 flex-1 max-w-[260px] rounded-lg border border-[#26263E] bg-[#0B0B14] px-3 py-2 text-sm font-semibold text-white focus:border-violet-500"
          />

          <div className="hidden sm:flex items-center gap-1 rounded-lg border border-[#24243B] bg-[#0B0B14] p-1">
            {(['16:9', '1:1', '9:16'] as AspectRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => commitDraft({ ...draft, aspectRatio: r })}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium cursor-pointer transition-colors ${
                  draft.aspectRatio === r
                    ? 'bg-violet-600 text-white'
                    : 'text-[#9A9AB5] hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Undo"
            onClick={handleUndo}
            disabled={histIndex <= 0}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#26263E] bg-[#0D0D17] text-[#C8C8DC] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Redo"
            onClick={handleRedo}
            disabled={histIndex >= history.length - 1}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#26263E] bg-[#0D0D17] text-[#C8C8DC] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2C2C46] bg-[#141422] px-3.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer hover:border-violet-500/70"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('png')}
            disabled={exporting !== null}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer hover:from-violet-500 hover:to-blue-500 disabled:opacity-60"
          >
            {exporting === 'png' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('jpeg')}
            disabled={exporting !== null}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-blue-500/45 bg-blue-600/20 px-3.5 text-xs font-semibold text-blue-100 whitespace-nowrap cursor-pointer hover:bg-blue-600/30 disabled:opacity-60"
          >
            {exporting === 'jpeg' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>JPG</span>
          </button>
        </div>
      </div>

      {/* Main Editor Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Live Canvas Stage */}
        <section className="lg:col-span-8 flex flex-col items-center justify-center rounded-xl border border-[#202033] bg-[#0B0B14] p-4 sm:p-6">
          <div className="flex w-full items-center justify-between pb-3 text-xs text-[#8D8DA8]">
            <span>Drag text or shapes directly on the canvas to reposition</span>
            <span className="font-mono tabular-nums">
              {dims.width}×{dims.height} · Exports {usage.exportsUsed}/{FREE_TIER_LIMITS.exportsPerMonth}
            </span>
          </div>

          <div className="flex w-full items-center justify-center rounded-lg bg-[#050509] p-2 sm:p-3">
            <canvas
              ref={canvasRef}
              tabIndex={0}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={(e) => {
                if (!selectedLayer) return;
                const step = e.shiftKey ? 0.04 : 0.01;
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  updateLayer(selectedLayer.id, { x: clampNormalized(selectedLayer.x - step, 0.01) });
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  updateLayer(selectedLayer.id, { x: clampNormalized(selectedLayer.x + step, 0.01) });
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  updateLayer(selectedLayer.id, { y: clampNormalized(selectedLayer.y - step, 0.01) });
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  updateLayer(selectedLayer.id, { y: clampNormalized(selectedLayer.y + step, 0.01) });
                } else if (e.key === 'Delete' || e.key === 'Backspace') {
                  e.preventDefault();
                  deleteSelected();
                }
              }}
              className={`${ratioClass} rounded-md shadow-2xl cursor-grab active:cursor-grabbing touch-none`}
              aria-label="Interactive thumbnail editor canvas"
            />
          </div>

          {/* Mobile ratio switcher + JPG quality bar */}
          <div className="mt-4 flex w-full flex-wrap items-center justify-between gap-3 text-xs text-[#9C9CB8]">
            <div className="flex sm:hidden items-center gap-1 rounded-lg border border-[#24243B] bg-[#10101B] p-1">
              {(['16:9', '1:1', '9:16'] as AspectRatio[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => commitDraft({ ...draft, aspectRatio: r })}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs ${
                    draft.aspectRatio === r ? 'bg-violet-600 text-white' : 'text-[#9A9AB5]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="jpg-quality" className="text-xs text-[#9595B2]">
                JPG Quality
              </label>
              <input
                id="jpg-quality"
                type="range"
                min={70}
                max={100}
                value={jpgQuality}
                onChange={(e) => setJpgQuality(Number(e.target.value))}
                className="w-24 accent-violet-500"
              />
              <span className="font-mono text-xs text-white tabular-nums">{jpgQuality}%</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={duplicateSelected}
                disabled={!selectedLayer}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#26263E] px-2.5 text-xs text-[#C8C8DC] hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Duplicate
              </button>
              <button
                type="button"
                onClick={() => moveSelectedOrder('up')}
                disabled={!selectedLayer}
                aria-label="Bring layer forward"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border border-[#26263E] text-[#C8C8DC] hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveSelectedOrder('down')}
                disabled={!selectedLayer}
                aria-label="Send layer backward"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border border-[#26263E] text-[#C8C8DC] hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={deleteSelected}
                disabled={!selectedLayer}
                aria-label="Delete selected layer"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border border-[#26263E] text-red-300 hover:bg-red-500/15 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Inspector Panel */}
        <aside className="lg:col-span-4 rounded-xl border border-[#202033] bg-[#10101B] overflow-hidden">
          <div className="grid grid-cols-4 border-b border-[#202033] bg-[#0C0C16]">
            {(
              [
                ['text', 'Text'],
                ['shapes', 'Shapes'],
                ['background', 'Backdrop'],
                ['adjust', 'Adjust'],
              ] as Array<[InspectorTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`min-h-[44px] text-xs font-semibold cursor-pointer transition-colors ${
                  tab === id
                    ? 'border-b-2 border-violet-500 bg-[#141424] text-white'
                    : 'text-[#8F8FAC] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[68vh] overflow-y-auto p-5 space-y-5">
            {/* TEXT TAB */}
            {tab === 'text' && (
              <>
                <button
                  type="button"
                  onClick={addTextLayer}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-violet-600/20 border border-violet-500/40 text-xs font-semibold text-violet-100 hover:bg-violet-600/30 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Add Text Layer
                </button>

                {/* Layer picker */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#8D8DA8]">Text layers</p>
                  {draft.layers
                    .filter((l): l is TextLayer => l.kind === 'text')
                    .map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelectedId(l.id)}
                        className={`flex min-h-[38px] w-full items-center justify-between rounded-lg border px-3 text-left text-xs cursor-pointer ${
                          selectedId === l.id
                            ? 'border-violet-500 bg-violet-600/15 text-white'
                            : 'border-[#23233A] bg-[#0B0B14] text-[#A2A2BC] hover:text-white'
                        }`}
                      >
                        <span className="truncate font-medium">{l.text || '(Empty)'}</span>
                        <span className="ml-2 font-mono text-[10px] text-[#7E7E9C] tabular-nums">
                          {l.fontSize}px
                        </span>
                      </button>
                    ))}
                </div>

                {selectedLayer && selectedLayer.kind === 'text' ? (
                  <div className="space-y-4 border-t border-[#1F1F32] pt-4">
                    <div>
                      <label className="block text-xs font-medium text-[#A1A1BD]">Content</label>
                      <textarea
                        rows={2}
                        value={selectedLayer.text}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, { text: e.target.value }, false)
                        }
                        className="mt-1.5 w-full resize-none rounded-lg border border-[#272740] bg-[#0B0B14] px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#A1A1BD]">Font</label>
                      <select
                        value={selectedLayer.fontFamily}
                        onChange={(e) =>
                          updateLayer(
                            selectedLayer.id,
                            { fontFamily: e.target.value as EditorFont },
                            true
                          )
                        }
                        className="mt-1.5 w-full rounded-lg border border-[#272740] bg-[#0B0B14] px-3 py-2 text-sm text-white"
                      >
                        {FONTS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="flex justify-between text-xs text-[#A1A1BD]">
                          <span>Size</span>
                          <span className="font-mono text-white tabular-nums">
                            {selectedLayer.fontSize}px
                          </span>
                        </label>
                        <input
                          type="range"
                          min={20}
                          max={160}
                          value={selectedLayer.fontSize}
                          onChange={(e) =>
                            updateLayer(
                              selectedLayer.id,
                              { fontSize: Number(e.target.value) },
                              false
                            )
                          }
                          className="mt-2 w-full accent-violet-500"
                        />
                      </div>
                      <div>
                        <label className="flex justify-between text-xs text-[#A1A1BD]">
                          <span>Rotate</span>
                          <span className="font-mono text-white tabular-nums">
                            {selectedLayer.rotation}°
                          </span>
                        </label>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          value={selectedLayer.rotation}
                          onChange={(e) =>
                            updateLayer(
                              selectedLayer.id,
                              { rotation: Number(e.target.value) },
                              false
                            )
                          }
                          className="mt-2 w-full accent-violet-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#A1A1BD]">Text Color</label>
                        <input
                          type="color"
                          value={selectedLayer.color}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, { color: e.target.value }, false)
                          }
                          className="mt-1.5 h-9 w-full cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#A1A1BD]">Outline Color</label>
                        <input
                          type="color"
                          value={selectedLayer.strokeColor}
                          onChange={(e) =>
                            updateLayer(
                              selectedLayer.id,
                              { strokeColor: e.target.value },
                              false
                            )
                          }
                          className="mt-1.5 h-9 w-full cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#8D8DA8]">Quick colors</span>
                      <div className="flex items-center gap-1.5">
                        {['#FFFFFF', '#FDE047', '#C4B5FD', '#60A5FA', '#FB7185', '#09090F'].map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            aria-label={`Set text color ${swatch}`}
                            onClick={() => updateLayer(selectedLayer.id, { color: swatch }, true)}
                            className={`h-5 w-5 rounded border cursor-pointer ${
                              selectedLayer.color.toLowerCase() === swatch.toLowerCase()
                                ? 'border-white scale-110'
                                : 'border-white/20'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <label className="flex items-center gap-2 text-xs text-[#A1A1BD] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedLayer.bgFill)}
                          onChange={(e) =>
                            updateLayer(
                              selectedLayer.id,
                              { bgFill: e.target.checked ? '#7C3AED' : '' },
                              true
                            )
                          }
                          className="h-4 w-4 accent-violet-500"
                        />
                        <span>Text highlight box</span>
                      </label>
                      {selectedLayer.bgFill && (
                        <input
                          type="color"
                          aria-label="Text highlight color"
                          value={selectedLayer.bgFill}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, { bgFill: e.target.value }, false)
                          }
                          className="h-7 w-14 cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                        />
                      )}
                    </div>

                    <div>
                      <label className="flex justify-between text-xs text-[#A1A1BD]">
                        <span>Outline Width</span>
                        <span className="font-mono text-white tabular-nums">
                          {selectedLayer.strokeWidth}px
                        </span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={20}
                        value={selectedLayer.strokeWidth}
                        onChange={(e) =>
                          updateLayer(
                            selectedLayer.id,
                            { strokeWidth: Number(e.target.value) },
                            false
                          )
                        }
                        className="mt-2 w-full accent-violet-500"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 rounded-lg border border-[#26263E] bg-[#0B0B14] p-1">
                        {(['left', 'center', 'right'] as const).map((al) => {
                          const Icon =
                            al === 'left'
                              ? AlignLeft
                              : al === 'center'
                                ? AlignCenter
                                : AlignRight;
                          return (
                            <button
                              key={al}
                              type="button"
                              aria-label={`Align ${al}`}
                              onClick={() => updateLayer(selectedLayer.id, { align: al }, true)}
                              className={`flex h-8 w-8 items-center justify-center rounded cursor-pointer ${
                                selectedLayer.align === al
                                  ? 'bg-violet-600 text-white'
                                  : 'text-[#9A9AB5] hover:text-white'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateLayer(
                              selectedLayer.id,
                              { bold: !selectedLayer.bold },
                              true
                            )
                          }
                          className={`h-9 w-9 rounded-lg border text-xs font-bold cursor-pointer ${
                            selectedLayer.bold
                              ? 'border-violet-500 bg-violet-600/25 text-white'
                              : 'border-[#26263E] text-[#9A9AB5]'
                          }`}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateLayer(
                              selectedLayer.id,
                              { italic: !selectedLayer.italic },
                              true
                            )
                          }
                          className={`h-9 w-9 rounded-lg border text-xs italic font-semibold cursor-pointer ${
                            selectedLayer.italic
                              ? 'border-violet-500 bg-violet-600/25 text-white'
                              : 'border-[#26263E] text-[#9A9AB5]'
                          }`}
                        >
                          I
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateLayer(
                              selectedLayer.id,
                              { uppercase: !selectedLayer.uppercase },
                              true
                            )
                          }
                          className={`h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            selectedLayer.uppercase
                              ? 'border-violet-500 bg-violet-600/25 text-white'
                              : 'border-[#26263E] text-[#9A9AB5]'
                          }`}
                        >
                          AA
                        </button>
                      </div>
                    </div>

                    <label className="flex items-center justify-between text-xs text-[#C6C6DE] cursor-pointer">
                      <span>Drop shadow</span>
                      <input
                        type="checkbox"
                        checked={selectedLayer.shadow}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, { shadow: e.target.checked }, true)
                        }
                        className="h-4 w-4 accent-violet-500"
                      />
                    </label>
                  </div>
                ) : (
                  <p className="text-xs text-[#80809D]">
                    Select a text layer above or click one on the canvas to edit styling.
                  </p>
                )}
              </>
            )}

            {/* SHAPES TAB */}
            {tab === 'shapes' && (
              <>
                <div>
                  <p className="text-xs font-medium text-[#8D8DA8]">Add shape overlay</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(
                      [
                        ['rect', 'Rectangle'],
                        ['pill', 'Rounded Badge'],
                        ['circle', 'Circle'],
                        ['arrow', 'Arrow'],
                        ['gradient-band', 'Dark Scrim'],
                      ] as Array<[ShapeKind, string]>
                    ).map(([kind, label]) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => addShapeLayer(kind)}
                        className="min-h-[38px] rounded-lg border border-[#26263E] bg-[#0B0B14] px-3 text-xs font-medium text-[#DCDCEE] hover:border-violet-500 cursor-pointer"
                      >
                        + {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#8D8DA8]">Shape layers</p>
                  {draft.layers
                    .filter((l): l is ShapeLayer => l.kind === 'shape')
                    .map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelectedId(l.id)}
                        className={`flex min-h-[36px] w-full items-center justify-between rounded-lg border px-3 text-xs capitalize cursor-pointer ${
                          selectedId === l.id
                            ? 'border-violet-500 bg-violet-600/15 text-white'
                            : 'border-[#23233A] bg-[#0B0B14] text-[#A2A2BC]'
                        }`}
                      >
                        <span>{l.shapeType.replace('-', ' ')}</span>
                        <span
                          className="h-3.5 w-3.5 rounded border border-white/20"
                          style={{ backgroundColor: l.color }}
                        />
                      </button>
                    ))}
                </div>

                {selectedLayer && selectedLayer.kind === 'shape' && (
                  <div className="space-y-4 border-t border-[#1F1F32] pt-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#A1A1BD]">Fill Color</label>
                        <input
                          type="color"
                          value={selectedLayer.color}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, { color: e.target.value }, false)
                          }
                          className="mt-1.5 h-9 w-full cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                        />
                      </div>
                      <div>
                        <label className="flex justify-between text-xs text-[#A1A1BD]">
                          <span>Opacity</span>
                          <span className="font-mono text-white tabular-nums">
                            {Math.round(selectedLayer.opacity * 100)}%
                          </span>
                        </label>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.02}
                          value={selectedLayer.opacity}
                          onChange={(e) =>
                            updateLayer(
                              selectedLayer.id,
                              { opacity: Number(e.target.value) },
                              false
                            )
                          }
                          className="mt-2.5 w-full accent-violet-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="flex justify-between text-xs text-[#A1A1BD]">
                          <span>Width</span>
                          <span className="font-mono text-white tabular-nums">
                            {Math.round(selectedLayer.w * 100)}%
                          </span>
                        </label>
                        <input
                          type="range"
                          min={0.06}
                          max={1}
                          step={0.01}
                          value={selectedLayer.w}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, { w: Number(e.target.value) }, false)
                          }
                          className="mt-2 w-full accent-violet-500"
                        />
                      </div>
                      <div>
                        <label className="flex justify-between text-xs text-[#A1A1BD]">
                          <span>Height</span>
                          <span className="font-mono text-white tabular-nums">
                            {Math.round(selectedLayer.h * 100)}%
                          </span>
                        </label>
                        <input
                          type="range"
                          min={0.03}
                          max={1}
                          step={0.01}
                          value={selectedLayer.h}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, { h: Number(e.target.value) }, false)
                          }
                          className="mt-2 w-full accent-violet-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="flex justify-between text-xs text-[#A1A1BD]">
                        <span>Rotation</span>
                        <span className="font-mono text-white tabular-nums">
                          {selectedLayer.rotation}°
                        </span>
                      </label>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selectedLayer.rotation}
                        onChange={(e) =>
                          updateLayer(
                            selectedLayer.id,
                            { rotation: Number(e.target.value) },
                            false
                          )
                        }
                        className="mt-2 w-full accent-violet-500"
                      />
                    </div>

                    {selectedLayer.shapeType !== 'gradient-band' && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-[#A1A1BD]">Border Color</label>
                          <input
                            type="color"
                            value={selectedLayer.borderColor === 'transparent' ? '#A78BFA' : selectedLayer.borderColor}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, { borderColor: e.target.value }, false)
                            }
                            className="mt-1.5 h-9 w-full cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                          />
                        </div>
                        <div>
                          <label className="flex justify-between text-xs text-[#A1A1BD]">
                            <span>Border</span>
                            <span className="font-mono text-white tabular-nums">
                              {selectedLayer.borderWidth}px
                            </span>
                          </label>
                          <input
                            type="range"
                            min={0}
                            max={16}
                            value={selectedLayer.borderWidth}
                            onChange={(e) =>
                              updateLayer(
                                selectedLayer.id,
                                { borderWidth: Number(e.target.value) },
                                false
                              )
                            }
                            className="mt-2.5 w-full accent-violet-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* BACKGROUND TAB */}
            {tab === 'background' && (
              <>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[#24243B] bg-[#0B0B14] p-1">
                  {(['image', 'gradient', 'solid'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => commitDraft({ ...draft, backgroundMode: mode })}
                      className={`rounded-md py-2 text-xs font-semibold capitalize cursor-pointer ${
                        draft.backgroundMode === mode
                          ? 'bg-violet-600 text-white'
                          : 'text-[#9A9AB5] hover:text-white'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <input
                  ref={uploadRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleBgUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => uploadRef.current?.click()}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#38385C] bg-[#0B0B14] text-xs font-semibold text-white hover:border-violet-400 cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-violet-400" />
                  <span>Upload Your Photo</span>
                </button>

                {draft.backgroundMode === 'solid' && (
                  <div>
                    <label className="block text-xs text-[#A1A1BD]">Background Color</label>
                    <input
                      type="color"
                      value={draft.backgroundColor}
                      onChange={(e) =>
                        commitDraft({ ...draft, backgroundColor: e.target.value }, false)
                      }
                      className="mt-1.5 h-10 w-full cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                    />
                  </div>
                )}

                {draft.backgroundMode === 'gradient' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#A1A1BD]">Start</label>
                        <input
                          type="color"
                          value={draft.backgroundColor}
                          onChange={(e) =>
                            commitDraft({ ...draft, backgroundColor: e.target.value }, false)
                          }
                          className="mt-1 h-9 w-full cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#A1A1BD]">End</label>
                        <input
                          type="color"
                          value={draft.gradientEndColor}
                          onChange={(e) =>
                            commitDraft({ ...draft, gradientEndColor: e.target.value }, false)
                          }
                          className="mt-1 h-9 w-full cursor-pointer rounded border border-[#272740] bg-[#0B0B14]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="flex justify-between text-xs text-[#A1A1BD]">
                        <span>Gradient Angle</span>
                        <span className="font-mono text-white tabular-nums">
                          {draft.gradientAngle}°
                        </span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={draft.gradientAngle}
                        onChange={(e) =>
                          commitDraft({ ...draft, gradientAngle: Number(e.target.value) }, false)
                        }
                        className="mt-2 w-full accent-violet-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {GRADIENT_PRESETS.map((g) => (
                        <button
                          key={g.name}
                          type="button"
                          onClick={() =>
                            commitDraft({
                              ...draft,
                              backgroundMode: 'gradient',
                              backgroundColor: g.start,
                              gradientEndColor: g.end,
                            })
                          }
                          className="flex min-h-[38px] items-center gap-2 rounded-lg border border-[#272740] px-2.5 text-xs text-[#DCDCEE] hover:border-violet-500 cursor-pointer"
                        >
                          <span
                            className="h-4 w-6 rounded"
                            style={{
                              background: `linear-gradient(135deg, ${g.start}, ${g.end})`,
                            }}
                          />
                          <span className="truncate">{g.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-xs font-medium text-[#8D8DA8]">Studio photo library</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {STUDIO_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          commitDraft({
                            ...draft,
                            backgroundMode: 'image',
                            backgroundUrl: tpl.imageUrl,
                          })
                        }
                        className={`overflow-hidden rounded-lg border cursor-pointer ${
                          draft.backgroundMode === 'image' && draft.backgroundUrl === tpl.imageUrl
                            ? 'border-violet-500'
                            : 'border-[#24243B] hover:border-[#3D3D63]'
                        }`}
                      >
                        <img
                          src={tpl.imageUrl}
                          alt={tpl.title}
                          referrerPolicy="no-referrer"
                          className="aspect-video w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ADJUST TAB */}
            {tab === 'adjust' && (
              <div className="space-y-4">
                {(
                  [
                    ['brightness', 'Brightness', 40, 160, '%'],
                    ['contrast', 'Contrast', 40, 160, '%'],
                    ['saturation', 'Saturation', 0, 200, '%'],
                    ['blur', 'Blur', 0, 12, 'px'],
                    ['vignette', 'Vignette', 0, 90, '%'],
                  ] as const
                ).map(([key, label, min, max, unit]) => (
                  <div key={key}>
                    <label className="flex justify-between text-xs text-[#B5B5CF]">
                      <span>{label}</span>
                      <span className="font-mono text-white tabular-nums">
                        {draft.adjustments[key]}
                        {unit}
                      </span>
                    </label>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={draft.adjustments[key]}
                      onChange={(e) =>
                        commitDraft(
                          {
                            ...draft,
                            adjustments: {
                              ...draft.adjustments,
                              [key]: Number(e.target.value),
                            },
                          },
                          false
                        )
                      }
                      className="mt-2 w-full accent-violet-500"
                    />
                  </div>
                ))}

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      commitDraft({
                        ...draft,
                        adjustments: {
                          ...draft.adjustments,
                          flipX: !draft.adjustments.flipX,
                        },
                      })
                    }
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      draft.adjustments.flipX
                        ? 'border-violet-500 bg-violet-600/20 text-white'
                        : 'border-[#272740] text-[#B8B8D2]'
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" /> Flip H
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitDraft({
                        ...draft,
                        adjustments: {
                          ...draft.adjustments,
                          flipY: !draft.adjustments.flipY,
                        },
                      })
                    }
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      draft.adjustments.flipY
                        ? 'border-violet-500 bg-violet-600/20 text-white'
                        : 'border-[#272740] text-[#B8B8D2]'
                    }`}
                  >
                    <FlipVertical2 className="h-3.5 w-3.5" /> Flip V
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    commitDraft({ ...draft, adjustments: { ...DEFAULT_ADJUSTMENTS } })
                  }
                  className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-[#272740] text-xs font-medium text-[#A2A2BC] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Adjustments
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
