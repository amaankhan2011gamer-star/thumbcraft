import type { CanvasLayer, ShapeLayer, TextLayer, ThumbnailProject } from '../types';
import { computeCoverCrop, getExportDimensions } from './canvasMath';

export interface LayerBounds {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderOptions {
  selectedLayerId?: string | null;
  showGuides?: boolean;
  snapX?: boolean;
  snapY?: boolean;
  backgroundImage?: HTMLImageElement | null;
}

const imageCache = new Map<string, HTMLImageElement>();

export function loadImageCached(url: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const existing = imageCache.get(url);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(url) && !url.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      imageCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

function drawShapeLayer(
  ctx: CanvasRenderingContext2D,
  layer: ShapeLayer,
  W: number,
  H: number
): LayerBounds {
  const cx = layer.x * W;
  const cy = layer.y * H;
  const bw = layer.w * W;
  const bh = layer.h * H;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));

  if (layer.shapeType === 'gradient-band') {
    const isHorizontal = bw < bh * 1.15 || H > W;
    const grad = isHorizontal && H > W
      ? ctx.createLinearGradient(0, -bh * 0.5, 0, bh * 0.5)
      : ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    if (H > W && bw >= W * 0.9) {
      grad.addColorStop(0, 'rgba(6,6,12,0)');
      grad.addColorStop(0.5, layer.color);
      grad.addColorStop(1, layer.color);
    } else {
      grad.addColorStop(0, layer.color);
      grad.addColorStop(0.55, layer.color);
      grad.addColorStop(1, 'rgba(6,6,12,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
  } else if (layer.shapeType === 'circle') {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, bw * 0.5, bh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (layer.borderWidth > 0) {
      ctx.strokeStyle = layer.borderColor;
      ctx.lineWidth = layer.borderWidth;
      ctx.stroke();
    }
  } else if (layer.shapeType === 'arrow') {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    const hw = bw * 0.5;
    const hh = bh * 0.5;
    ctx.moveTo(-hw, -hh * 0.36);
    ctx.lineTo(hw * 0.12, -hh * 0.36);
    ctx.lineTo(hw * 0.12, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(hw * 0.12, hh);
    ctx.lineTo(hw * 0.12, hh * 0.36);
    ctx.lineTo(-hw, hh * 0.36);
    ctx.closePath();
    ctx.fill();
    if (layer.borderWidth > 0) {
      ctx.strokeStyle = layer.borderColor;
      ctx.lineWidth = layer.borderWidth;
      ctx.stroke();
    }
  } else {
    const r = layer.shapeType === 'pill' ? bh * 0.5 : layer.radius;
    ctx.fillStyle = layer.color;
    drawRoundedRect(ctx, -bw * 0.5, -bh * 0.5, bw, bh, r);
    ctx.fill();
    if (layer.borderWidth > 0) {
      ctx.strokeStyle = layer.borderColor;
      ctx.lineWidth = layer.borderWidth;
      ctx.stroke();
    }
  }

  ctx.restore();
  return { id: layer.id, x: cx - bw * 0.5, y: cy - bh * 0.5, w: bw, h: bh };
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  W: number,
  H: number
): LayerBounds {
  const scale = W / 1280;
  const fontSize = Math.max(14, Math.round(layer.fontSize * scale));
  const weight = layer.bold ? '800' : '500';
  const style = layer.italic ? 'italic ' : '';
  const family = `"${layer.fontFamily}", "Plus Jakarta Sans", sans-serif`;

  const displayStr = layer.uppercase ? layer.text.toUpperCase() : layer.text;
  const rawLines = displayStr.split('\n');
  const lineHeight = fontSize * 1.12;

  ctx.save();
  ctx.font = `${style}${weight} ${fontSize}px ${family}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = layer.align;

  const maxLineW = rawLines.reduce(
    (acc, ln) => Math.max(acc, ctx.measureText(ln || ' ').width),
    60 * scale
  );
  const totalH = Math.max(lineHeight, rawLines.length * lineHeight);
  const padX = layer.bgFill ? 24 * scale : 8 * scale;
  const padY = layer.bgFill ? 14 * scale : 4 * scale;

  const anchorX = layer.x * W;
  const anchorY = layer.y * H;

  const boxLeftLocal =
    layer.align === 'left'
      ? -padX
      : layer.align === 'right'
        ? -maxLineW - padX
        : -maxLineW * 0.5 - padX;
  const boxW = maxLineW + padX * 2;
  const boxH = totalH + padY * 2;

  ctx.translate(anchorX, anchorY);
  ctx.rotate((layer.rotation * Math.PI) / 180);

  if (layer.bgFill) {
    ctx.fillStyle = layer.bgFill;
    drawRoundedRect(ctx, boxLeftLocal, -boxH * 0.5, boxW, boxH, 16 * scale);
    ctx.fill();
  }

  const startY = -((rawLines.length - 1) * lineHeight) * 0.5;
  rawLines.forEach((line, idx) => {
    const ly = startY + idx * lineHeight;
    if (layer.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 18 * scale;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 6 * scale;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
    }

    if (layer.strokeWidth > 0) {
      ctx.strokeStyle = layer.strokeColor;
      ctx.lineWidth = layer.strokeWidth * scale * 1.4;
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeText(line, 0, ly);
      ctx.shadowColor = 'transparent';
    }
    ctx.fillStyle = layer.color;
    ctx.fillText(line, 0, ly);
  });

  ctx.restore();

  return {
    id: layer.id,
    x: anchorX + boxLeftLocal,
    y: anchorY - boxH * 0.5,
    w: boxW,
    h: boxH,
  };
}

export function renderThumbnailToCanvas(
  canvas: HTMLCanvasElement,
  project: ThumbnailProject,
  options: RenderOptions = {}
): LayerBounds[] {
  const { width: W, height: H } = getExportDimensions(project.aspectRatio);
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, W, H);

  // 1. Background layer
  ctx.save();
  if (project.backgroundMode === 'solid') {
    ctx.fillStyle = project.backgroundColor;
    ctx.fillRect(0, 0, W, H);
  } else if (project.backgroundMode === 'gradient' || !options.backgroundImage) {
    const rad = (project.gradientAngle * Math.PI) / 180;
    const dx = Math.cos(rad) * W * 0.5;
    const dy = Math.sin(rad) * H * 0.5;
    const grad = ctx.createLinearGradient(
      W * 0.5 - dx,
      H * 0.5 - dy,
      W * 0.5 + dx,
      H * 0.5 + dy
    );
    grad.addColorStop(0, project.backgroundColor || '#130D2E');
    grad.addColorStop(1, project.gradientEndColor || '#1D4ED8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  if (project.backgroundMode === 'image' && options.backgroundImage) {
    const adj = project.adjustments;
    const filters = [
      `brightness(${adj.brightness}%)`,
      `contrast(${adj.contrast}%)`,
      `saturate(${adj.saturation}%)`,
      adj.blur > 0 ? `blur(${adj.blur}px)` : '',
    ]
      .filter(Boolean)
      .join(' ');
    ctx.filter = filters;
    ctx.translate(adj.flipX ? W : 0, adj.flipY ? H : 0);
    ctx.scale(adj.flipX ? -1 : 1, adj.flipY ? -1 : 1);
    const crop = computeCoverCrop(
      options.backgroundImage.naturalWidth,
      options.backgroundImage.naturalHeight,
      W,
      H
    );
    ctx.drawImage(
      options.backgroundImage,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      W,
      H
    );
  }
  ctx.restore();

  // 2. Vignette overlay
  if (project.adjustments.vignette > 0) {
    ctx.save();
    const strength = Math.min(0.95, project.adjustments.vignette / 100);
    const outerR = Math.hypot(W, H) * 0.56;
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, outerR * 0.35, W * 0.5, H * 0.5, outerR);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(4,4,10,${strength})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // 3. Draw layers in order
  const bounds: LayerBounds[] = [];
  for (const layer of project.layers) {
    if (layer.kind === 'shape') {
      bounds.push(drawShapeLayer(ctx, layer, W, H));
    } else {
      bounds.push(drawTextLayer(ctx, layer, W, H));
    }
  }

  // 4. Editor guides & selection box (never drawn on export!)
  if (options.showGuides) {
    ctx.save();
    if (options.snapX) {
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(W * 0.5, 0);
      ctx.lineTo(W * 0.5, H);
      ctx.stroke();
    }
    if (options.snapY) {
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, H * 0.5);
      ctx.lineTo(W, H * 0.5);
      ctx.stroke();
    }
    if (options.selectedLayerId) {
      const sel = bounds.find((b) => b.id === options.selectedLayerId);
      if (sel) {
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 7]);
        ctx.strokeRect(sel.x - 6, sel.y - 6, sel.w + 12, sel.h + 12);
      }
    }
    ctx.restore();
  }

  return bounds;
}

export function findHitLayer(
  bounds: LayerBounds[],
  px: number,
  py: number,
  layers: CanvasLayer[]
): string | null {
  // Check top-most text layers first, then non-scrim shapes
  for (let i = bounds.length - 1; i >= 0; i--) {
    const b = bounds[i];
    const layer = layers.find((l) => l.id === b.id);
    if (!layer) continue;
    if (layer.kind === 'shape' && layer.shapeType === 'gradient-band') continue;
    if (px >= b.x - 10 && px <= b.x + b.w + 10 && py >= b.y - 10 && py <= b.y + b.h + 10) {
      return b.id;
    }
  }
  return null;
}

export async function generateThumbnailDataUrl(
  project: ThumbnailProject,
  format: 'image/png' | 'image/jpeg',
  quality = 0.94
): Promise<string> {
  const off = document.createElement('canvas');
  const img =
    project.backgroundMode === 'image' && project.backgroundUrl
      ? await loadImageCached(project.backgroundUrl)
      : null;
  renderThumbnailToCanvas(off, project, { backgroundImage: img, showGuides: false });
  return off.toDataURL(format, quality);
}

export async function generateCompactPreviewUrl(project: ThumbnailProject): Promise<string> {
  const off = document.createElement('canvas');
  const img =
    project.backgroundMode === 'image' && project.backgroundUrl
      ? await loadImageCached(project.backgroundUrl)
      : null;
  renderThumbnailToCanvas(off, project, { backgroundImage: img, showGuides: false });

  const thumb = document.createElement('canvas');
  const targetW = 420;
  const scale = targetW / off.width;
  thumb.width = targetW;
  thumb.height = Math.round(off.height * scale);
  const tctx = thumb.getContext('2d');
  tctx?.drawImage(off, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', 0.78);
}
