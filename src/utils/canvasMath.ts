import type { AspectRatio, UsageState } from '../types';

export interface Dimensions {
  width: number;
  height: number;
}

export interface CoverCrop {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function getExportDimensions(aspectRatio: AspectRatio): Dimensions {
  switch (aspectRatio) {
    case '1:1':
      return { width: 1080, height: 1080 };
    case '9:16':
      return { width: 1080, height: 1920 };
    case '16:9':
    default:
      return { width: 1280, height: 720 };
  }
}

export function computeCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): CoverCrop {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(1, srcW), sh: Math.max(1, srcH) };
  }
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  if (srcRatio > dstRatio) {
    const sw = srcH * dstRatio;
    return { sx: (srcW - sw) * 0.5, sy: 0, sw, sh: srcH };
  }
  const sh = srcW / dstRatio;
  return { sx: 0, sy: (srcH - sh) * 0.5, sw: srcW, sh };
}

export function clampNormalized(v: number, margin = 0.02): number {
  return Math.max(margin, Math.min(1 - margin, v));
}

export function formatMonthKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function createFreshUsage(monthKey = formatMonthKey()): UsageState {
  return {
    monthKey,
    conceptsUsed: 0,
    exportsUsed: 0,
    planId: 'free',
  };
}

export function canConsumeConcept(usage: UsageState, limit: number): boolean {
  if (usage.planId !== 'free') return true;
  return usage.conceptsUsed < limit;
}

export function canConsumeExport(usage: UsageState, limit: number): boolean {
  if (usage.planId !== 'free') return true;
  return usage.exportsUsed < limit;
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'thumbcraft-thumbnail';
}
