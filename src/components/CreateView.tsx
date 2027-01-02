import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Layers,
  Loader2,
  Palette,
  Settings2,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ALL_STYLES,
  STUDIO_TEMPLATES,
  type StudioTemplate,
} from '../data/templates';
import { FREE_TIER_LIMITS } from '../config/plans';
import { canConsumeConcept, getExportDimensions } from '../utils/canvasMath';
import type {
  AspectRatio,
  ConceptVariation,
  GenerationHistoryEntry,
  ThumbnailStyle,
  UsageState,
} from '../types';

interface CreateViewProps {
  usage: UsageState;
  aiEndpointUrl: string;
  sessionToken: string | null;
  onSignIn: () => void;
  onConceptConsumed: () => void;
  onRecordGeneration?: (entry: Omit<GenerationHistoryEntry, 'id' | 'createdAt'>) => void;
  onOpenTemplate: (template: StudioTemplate, ratio: AspectRatio) => void;
  onOpenConcept: (
    concept: ConceptVariation,
    style: ThumbnailStyle,
    ratio: AspectRatio,
    referencePreviewUrl?: string
  ) => void;
  onGoPricing: () => void;
  onOpenAiGuide: () => void;
  onNotify: (message: string, tone?: 'info' | 'error') => void;
}

const RATIOS: Array<{ id: AspectRatio; label: string; hint: string }> = [
  { id: '16:9', label: '16:9', hint: '1280×720' },
  { id: '1:1', label: '1:1', hint: '1080×1080' },
  { id: '9:16', label: '9:16', hint: '1080×1920' },
];

const QUICK_PROMPTS = [
  '$999 gaming laptop review',
  'Last minute 90+5 goal',
  '48 hrs in Tokyo vlog',
];

export function CreateView({
  usage,
  aiEndpointUrl,
  sessionToken,
  onSignIn,
  onConceptConsumed,
  onRecordGeneration,
  onOpenTemplate,
  onOpenConcept,
  onGoPricing,
  onOpenAiGuide,
  onNotify,
}: CreateViewProps) {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<ThumbnailStyle>('Gaming');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [refFile, setRefFile] = useState<{
    name: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [concepts, setConcepts] = useState<ConceptVariation[]>([]);
  const [sourceMode, setSourceMode] = useState<'local' | 'proxy'>('local');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canGenerate = canConsumeConcept(usage, FREE_TIER_LIMITS.conceptsPerMonth);
  const remaining = Math.max(0, FREE_TIER_LIMITS.conceptsPerMonth - usage.conceptsUsed);

  const processReferenceFile = (file: File) => {
    setError('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload a PNG, JPEG, or WebP reference image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Reference image must be smaller than 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRefFile({ name: file.name, mimeType: file.type, dataUrl: reader.result });
      }
    };
    reader.onerror = () => setError('Could not read the selected image file.');
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processReferenceFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processReferenceFile(file);
  };

  const handleGenerateConcepts = async () => {
    if (!sessionToken) {
      setError('Sign in first to generate concepts.');
      return;
    }
    const trimmed = prompt.trim();
    if (trimmed.length < 3) {
      setError('Describe your video or thumbnail idea (at least 3 characters).');
      return;
    }
    if (!canGenerate) {
      setError(
        `You reached your monthly Free demo limit (${FREE_TIER_LIMITS.conceptsPerMonth} concept sets). Open Pricing to reset the local demo counter or review plans.`
      );
      return;
    }

    setError('');
    setGenerating(true);

    try {
      const data = await callGemini<{ concepts?: ConceptVariation[] }>(conceptsUrl, {
        prompt: trimmed,
        style,
        aspectRatio,
        referenceImageBase64: refFile?.dataUrl,
      });
      if (!data.concepts?.length) throw new Error('Gemini returned no concepts.');
      setConcepts(data.concepts);
      setSourceMode('proxy');
      onConceptConsumed();
      onRecordGeneration?.({ prompt: trimmed, style, aspectRatio, status: 'success', source: 'proxy' });
    } catch (err) {
      onRecordGeneration?.({ prompt: trimmed, style, aspectRatio, status: 'failed', source: 'proxy' });
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const conceptsUrl = aiEndpointUrl.trim() || '/api/concepts';

  const callGemini = async <T,>(url: string, body: unknown): Promise<T> => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new Error(data.error || `Gemini request failed (${res.status}).`);
    return data;
  };

  const handleOpenWithImage = async (concept: ConceptVariation) => {
    setError('');
    // An uploaded photo is used directly as the background.
    if (refFile) {
      onOpenConcept(concept, style, aspectRatio, refFile.dataUrl);
      return;
    }
    setOpeningId(concept.id);
    try {
      const { image } = await callGemini<{ image?: string }>(conceptsUrl.replace(/concepts$/, 'image'), {
        prompt: `${prompt.trim()}. ${concept.visualPrompt}`,
        style,
        aspectRatio,
      });
      if (!image) throw new Error('Gemini returned no image.');
      onOpenConcept(concept, style, aspectRatio, image);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Image generation failed.';
      setError(message);
      onNotify(message, 'error');
    } finally {
      setOpeningId(null);
    }
  };

  const handleCopyPrompt = async (concept: ConceptVariation) => {
    try {
      await navigator.clipboard.writeText(concept.visualPrompt);
      setCopiedId(concept.id);
      onNotify('Copied image prompt to clipboard.');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Could not copy automatically. Select the prompt text manually.', 'error');
    }
  };

  const dims = getExportDimensions(aspectRatio);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10 animate-fade-up">
      {/* Hero heading + Usage summary */}
      <div className="flex flex-col gap-4 border-b border-[#1D1D2E] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.06] [text-wrap:balance]">
            Design YouTube thumbnails people actually click.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#A1A1BD]">
            Generate thumbnail ideas and artwork with Gemini, upload your own photography, customize every text and shape layer, and export crisp PNG or JPG files.
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0 border-t border-[#1D1D2E] pt-4 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs text-[#8A8AA6]">Monthly Concept Sets</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-white tabular-nums">
              {usage.conceptsUsed} / {FREE_TIER_LIMITS.conceptsPerMonth}
            </p>
            <p className="text-xs text-[#8A8AA6]">{remaining} remaining</p>
          </div>
          <button
            type="button"
            onClick={onGoPricing}
            className="min-h-[40px] rounded-lg border border-[#2C2C46] bg-[#131320] px-4 py-2 text-xs font-semibold text-[#E4E4F2] whitespace-nowrap shrink-0 cursor-pointer hover:border-violet-500/70 hover:text-white transition-colors"
          >
            View Plans
          </button>
        </div>
      </div>

      {/* Main Generator Workbench */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Controls Column */}
        <section
          aria-label="Thumbnail generator controls"
          className="lg:col-span-5 rounded-xl border border-[#202033] bg-[#10101B] p-5"
        >
          <div>
            <label htmlFor="thumb-prompt" className="block text-sm font-semibold text-white">
              Describe your video idea
            </label>
            <textarea
              id="thumb-prompt"
              rows={2}
              maxLength={600}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Example: Reviewing the fastest gaming laptop under $1,000..."
              className="mt-2 w-full resize-none rounded-lg border border-[#272740] bg-[#0B0B14] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-[#686884] focus:border-violet-500"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#7C7C98]">
              <span>Include numbers, price, or conflict for sharper hooks</span>
              <span className="font-mono tabular-nums">{prompt.length}/600</span>
            </div>

            {/* Quick sample prompts */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setPrompt(sample);
                    setError('');
                  }}
                  className="rounded-md border border-[#23233A] bg-[#0C0C16] px-2.5 py-1 text-[11px] text-[#A2A2BC] hover:border-violet-500/60 hover:text-white cursor-pointer transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Style selector */}
          <div className="mt-3.5">
            <span className="block text-sm font-semibold text-white">Creator Style</span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ALL_STYLES.map((item) => {
                const active = style === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setStyle(item)}
                    className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                      active
                        ? 'border-violet-500 bg-violet-600/20 text-white'
                        : 'border-[#25253B] bg-[#0D0D17] text-[#A2A2BC] hover:border-[#3A3A5A] hover:text-white'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Aspect ratio */}
          <div className="mt-3.5">
            <span className="block text-sm font-semibold text-white">Aspect Ratio</span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {RATIOS.map((r) => {
                const active = aspectRatio === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setAspectRatio(r.id)}
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg border px-3 py-1.5 cursor-pointer transition-all ${
                      active
                        ? 'border-blue-500 bg-blue-600/18 text-white'
                        : 'border-[#25253B] bg-[#0D0D17] text-[#A2A2BC] hover:border-[#3A3A5A] hover:text-white'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold">{r.label}</span>
                    <span className="mt-0.5 font-mono text-[11px] text-[#83839E] tabular-nums">
                      {r.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reference / Background Image Upload */}
          <div className="mt-3.5">
            <span className="block text-sm font-semibold text-white">
              Custom photo <span className="font-normal text-[#7E7E9B]">(optional)</span>
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            {refFile ? (
              <div className="mt-2 flex items-center gap-3 rounded-lg border border-[#272740] bg-[#0B0B14] p-2">
                <img
                  src={refFile.dataUrl}
                  alt="Uploaded custom preview"
                  className="h-12 w-20 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-white">{refFile.name}</p>
                  <p className="mt-0.5 text-xs text-[#82829D]">Will open inside the editor</p>
                </div>
                <button
                  type="button"
                  aria-label="Remove uploaded image"
                  onClick={() => setRefFile(null)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#9A9AB5] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                className={`mt-2 flex min-h-[68px] flex-col items-center justify-center rounded-lg border border-dashed px-4 py-2.5 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-violet-400 bg-violet-500/10'
                    : 'border-[#2E2E4A] bg-[#0B0B14] hover:border-violet-500/60'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Upload className="h-4 w-4 text-violet-400" aria-hidden="true" />
                  <p className="text-xs font-medium text-[#D6D6EA]">
                    Drop PNG, JPEG, or WebP, or click to browse
                  </p>
                </div>
                <p className="mt-0.5 text-[11px] text-[#7D7D99]">Sent to Google Gemini for ideas · Max 6 MB</p>
              </div>
            )}
          </div>

          {!sessionToken && error.startsWith('Sign in') && (
            <button
              type="button"
              onClick={onSignIn}
              className="mt-3 w-full min-h-[40px] rounded-lg bg-violet-600 px-4 text-sm font-semibold text-white cursor-pointer hover:bg-violet-500"
            >
              Sign in
            </button>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs leading-relaxed text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Action buttons */}
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={handleGenerateConcepts}
              disabled={generating}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white cursor-pointer transition-all hover:from-violet-500 hover:to-blue-500 disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{generating ? 'Generating...' : 'Generate Concepts'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAiGuide}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#2C2C46] bg-[#141422] px-4 py-2 text-xs font-semibold text-[#DCDCEE] whitespace-nowrap cursor-pointer hover:border-blue-500/60 hover:text-white transition-colors"
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              <span>AI Proxy</span>
            </button>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#7F7F9C]">
            {aiEndpointUrl
              ? 'Connected to your custom HTTPS AI proxy endpoint.'
              : 'Runs locally with zero API keys required. Connect an optional HTTPS proxy later if you want live LLM generation.'}
          </p>
        </section>

        {/* Results / Live Preview Column */}
        <section aria-label="Generated variations and preview" className="lg:col-span-7">
          {generating && (
            <div className="mb-6 rounded-xl border border-violet-500/30 bg-[#11111D] p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-hidden="true" />
                  <span className="text-sm font-medium text-white">
                    Building 3 high-contrast layout blueprints...
                  </span>
                </div>
                <span className="font-mono text-xs text-violet-300 tabular-nums">
                  {aspectRatio}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton-shimmer h-36 rounded-lg border border-[#202033]" />
                ))}
              </div>
            </div>
          )}

          {concepts.length > 0 ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white">
                  Concept Blueprints
                </h2>
                <span className="text-xs text-[#8D8DA8]">
                  {style} · {aspectRatio} · {sourceMode === 'proxy' ? 'Made with Gemini' : 'Built-in generator'}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4">
                {concepts.map((c) => {
                  const baseTpl =
                    STUDIO_TEMPLATES.find((t) => t.style === style) ?? STUDIO_TEMPLATES[0];
                  const bgSrc = refFile?.dataUrl || baseTpl.imageUrl;
                  return (
                    <article
                      key={c.id}
                      className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#23233A] bg-[#10101B] sm:grid-cols-12 transition-colors hover:border-violet-500/50"
                    >
                      <div className="relative sm:col-span-5 bg-[#09090F]">
                        <img
                          src={bgSrc}
                          alt={c.title}
                          className="h-44 w-full object-cover sm:h-full"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                        <div className="absolute inset-x-4 bottom-4">
                          {c.badgeText && (
                            <p
                              className="font-mono text-[11px] font-semibold uppercase tracking-wide"
                              style={{ color: c.accentColor }}
                            >
                              {c.badgeText}
                            </p>
                          )}
                          <p
                            className="font-display text-xl font-extrabold leading-tight"
                            style={{ color: c.textColor }}
                          >
                            {c.headline}
                          </p>
                          {c.subline && (
                            <p className="mt-0.5 text-xs font-medium text-white/85">
                              {c.subline}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col justify-between p-5 sm:col-span-7">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#8D8DA8]">
                            <span>{c.title}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{c.layoutPreset.replace('-', ' ')}</span>
                          </div>
                          <p className="mt-2.5 text-sm leading-relaxed text-[#C4C4DC]">
                            {c.compositionNote}
                          </p>
                          <div className="mt-3 flex items-center gap-2">
                            {[c.primaryColor, c.secondaryColor, c.accentColor, c.textColor].map(
                              (hex, idx) => (
                                <span
                                  key={`${hex}-${idx}`}
                                  title={hex}
                                  className="h-5 w-5 rounded border border-white/15"
                                  style={{ backgroundColor: hex }}
                                />
                              )
                            )}
                            <span className="ml-1 font-mono text-[11px] text-[#7D7D98]">
                              {c.primaryColor}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyPrompt(c)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#2B2B45] bg-[#131320] px-3 text-xs font-semibold text-[#C8C8DF] hover:text-white cursor-pointer transition-colors"
                          >
                            {copiedId === c.id ? (
                              <Check className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedId === c.id ? 'Copied' : 'Copy Prompt'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={openingId !== null}
                            onClick={() => handleOpenWithImage(c)}
                            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white cursor-pointer hover:from-violet-500 hover:to-blue-500 transition-all"
                          >
                            <span>{openingId === c.id ? 'Creating image…' : 'Open in Editor'}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col justify-between rounded-xl border border-[#202033] bg-[#0F0F1A] p-6 sm:p-7">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Start with a studio composition
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#9C9CB8]">
                  Generate three tailored concept layouts on the left, or open any bundled studio template directly in the layered canvas editor.
                </p>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {STUDIO_TEMPLATES.slice(0, 2).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onOpenTemplate(tpl, aspectRatio)}
                      className="group overflow-hidden rounded-lg border border-[#24243B] bg-[#0A0A12] text-left cursor-pointer transition-colors hover:border-violet-500/60"
                    >
                      <div className="relative aspect-video overflow-hidden">
                        <img
                          src={tpl.imageUrl}
                          alt={tpl.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                        <div className="absolute inset-x-3 bottom-3">
                          <p className="font-mono text-[11px] font-semibold text-violet-300">
                            {tpl.badgeText}
                          </p>
                          <p className="font-display text-lg font-extrabold text-white">
                            {tpl.headline}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <span className="text-[#B8B8D2]">
                          {tpl.style} · {tpl.title}
                        </span>
                        <span className="font-semibold text-violet-300 group-hover:text-white">
                          Edit
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-5 border-t border-[#1F1F33] pt-5 sm:grid-cols-3">
                {[
                  {
                    icon: Wand2,
                    title: '01. Generate ideas',
                    detail: 'Describe your video hook to get 3 layout blueprints and prompts.',
                  },
                  {
                    icon: Layers,
                    title: '02. Edit layers',
                    detail: 'Drag headlines, swap backdrops, tweak colors, and upload photos.',
                  },
                  {
                    icon: Palette,
                    title: '03. Export & save',
                    detail: 'Download crisp PNG/JPG files and keep drafts in browser storage.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="space-y-1.5">
                      <Icon className="h-4 w-4 text-violet-400" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                      <p className="text-xs leading-relaxed text-[#8E8EA9]">{item.detail}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* All 6 Studio Starter Templates */}
      <section aria-label="Starter studio templates" className="mt-14 border-t border-[#1D1D2E] pt-10">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Starter Studio Templates
            </h2>
            <p className="mt-1 text-sm text-[#9595B2]">
              Six high-contrast creator templates bundled directly inside the app for instant offline editing.
            </p>
          </div>
          <span className="font-mono text-xs text-[#7D7D9A] tabular-nums">
            Target ratio: {aspectRatio} ({dims.width}×{dims.height})
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STUDIO_TEMPLATES.map((tpl) => (
            <article
              key={tpl.id}
              onClick={() => onOpenTemplate(tpl, aspectRatio)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onOpenTemplate(tpl, aspectRatio);
              }}
              className="group overflow-hidden rounded-xl border border-[#202033] bg-[#10101B] cursor-pointer transition-all hover:border-violet-500/60"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-[#09090F]">
                <img
                  src={tpl.imageUrl}
                  alt={tpl.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="absolute inset-x-4 bottom-3.5">
                  <p className="font-mono text-[11px] font-semibold text-violet-300">
                    {tpl.badgeText}
                  </p>
                  <p className="font-display text-xl font-extrabold leading-tight text-white">
                    {tpl.headline}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-white">{tpl.title}</h3>
                  <p className="truncate text-xs text-[#8D8DA8]">
                    {tpl.style} · {tpl.subtitle}
                  </p>
                </div>
                <span className="text-xs font-semibold text-violet-300 whitespace-nowrap shrink-0 group-hover:text-white">
                  Customize
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
