import type { GenerationHistoryEntry, StyleStat, UsageBucket } from '../types';

export function computeSuccessRate(success: number, failed: number): number {
  const total = Math.max(0, success) + Math.max(0, failed);
  if (total === 0) return 0;
  return Math.round((Math.max(0, success) / total) * 1000) / 10;
}

export function normalizeBackendUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function isAllowedBackendUrl(raw: string): boolean {
  const cleaned = normalizeBackendUrl(raw);
  if (!cleaned) return false;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const DEFAULT_BACKEND_URL = 'https://thumbcraft-s17f.onrender.com';

export function resolveBackendUrl(
  overrideUrl?: string | null,
  envUrl?: string | null,
  defaultUrl: string = DEFAULT_BACKEND_URL
): string {
  const cleanOverride = normalizeBackendUrl(overrideUrl ?? '');
  if (cleanOverride && isAllowedBackendUrl(cleanOverride)) {
    return cleanOverride;
  }
  const cleanEnv = normalizeBackendUrl(envUrl ?? '');
  if (cleanEnv && isAllowedBackendUrl(cleanEnv)) {
    return cleanEnv;
  }
  const cleanDefault = normalizeBackendUrl(defaultUrl);
  return isAllowedBackendUrl(cleanDefault) ? cleanDefault : '';
}

export function getPeakBucketTotal(buckets: UsageBucket[]): number {
  if (!buckets.length) return 1;
  return Math.max(1, ...buckets.map((b) => b.total));
}

export function summarizeStyleCounts(
  entries: Pick<GenerationHistoryEntry, 'style' | 'status'>[]
): StyleStat[] {
  const successful = entries.filter((e) => e.status === 'success');
  const total = successful.length;
  const counts = new Map<string, number>();
  for (const item of successful) {
    counts.set(item.style, (counts.get(item.style) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([style, count]) => ({
      style,
      count,
      sharePct: total > 0 ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export function formatShortDate(isoOrMs: string | number): string {
  const d = new Date(isoOrMs);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeDate(isoOrMs: string | number): string {
  const ts = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return formatShortDate(ts);
}
