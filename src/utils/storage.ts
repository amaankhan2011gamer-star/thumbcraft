import type { OptionalAiEndpointConfig, ThumbnailProject, UsageState } from '../types';
import { createFreshUsage, formatMonthKey } from './canvasMath';
import {
  STUDIO_TEMPLATES,
  createProjectFromTemplate,
  resolveLegacyBackgroundUrl,
} from '../data/templates';

const PROJECTS_KEY = 'thumbcraft_projects_v2';
const SEEDED_KEY = 'thumbcraft_seeded_v2';
const USAGE_KEY = 'thumbcraft_usage_v2';
const AI_ENDPOINT_KEY = 'thumbcraft_ai_endpoint_v1';
const MAX_STORED_PROJECTS = 24;

function buildSeedProjects(): ThumbnailProject[] {
  const now = Date.now();
  const gaming = createProjectFromTemplate(STUDIO_TEMPLATES[0], '16:9');
  gaming.id = 'seed_gaming_clutch';
  gaming.updatedAt = now - 1000 * 60 * 60 * 5;

  const tech = createProjectFromTemplate(STUDIO_TEMPLATES[2], '16:9');
  tech.id = 'seed_tech_review';
  tech.updatedAt = now - 1000 * 60 * 60 * 24;

  return [gaming, tech];
}

export function loadProjects(): ThumbnailProject[] {
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (!raw) {
      if (!window.localStorage.getItem(SEEDED_KEY)) {
        const seeded = buildSeedProjects();
        saveProjects(seeded);
        window.localStorage.setItem(SEEDED_KEY, '1');
        return seeded;
      }
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as ThumbnailProject[]).map((p) => ({
      ...p,
      backgroundUrl: resolveLegacyBackgroundUrl(p.backgroundUrl, p.style),
    }));
  } catch {
    return [];
  }
}

export function saveProjects(projects: ThumbnailProject[]): boolean {
  try {
    const trimmed = projects.slice(0, MAX_STORED_PROJECTS);
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(trimmed));
    window.localStorage.setItem(SEEDED_KEY, '1');
    return true;
  } catch {
    // Retry without large preview data URLs if browser storage quota is tight
    try {
      const compact = projects.slice(0, MAX_STORED_PROJECTS).map((p) => ({
        ...p,
        previewDataUrl: undefined,
      }));
      window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function upsertProject(project: ThumbnailProject): ThumbnailProject[] {
  const existing = loadProjects();
  const next = [project, ...existing.filter((p) => p.id !== project.id)].slice(
    0,
    MAX_STORED_PROJECTS
  );
  saveProjects(next);
  return next;
}

export function deleteProjectById(id: string): ThumbnailProject[] {
  const next = loadProjects().filter((p) => p.id !== id);
  saveProjects(next);
  return next;
}

export function loadUsage(): UsageState {
  const currentMonth = formatMonthKey();
  try {
    const raw = window.localStorage.getItem(USAGE_KEY);
    if (!raw) return createFreshUsage(currentMonth);
    const parsed = JSON.parse(raw) as UsageState;
    if (!parsed || parsed.monthKey !== currentMonth) {
      return createFreshUsage(currentMonth);
    }
    return {
      monthKey: currentMonth,
      conceptsUsed: Math.max(0, Number(parsed.conceptsUsed) || 0),
      exportsUsed: Math.max(0, Number(parsed.exportsUsed) || 0),
      planId: 'free',
    };
  } catch {
    return createFreshUsage(currentMonth);
  }
}

export function saveUsage(usage: UsageState): void {
  try {
    window.localStorage.setItem(USAGE_KEY, JSON.stringify(usage));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetUsage(): UsageState {
  const fresh = createFreshUsage();
  saveUsage(fresh);
  return fresh;
}

export function loadAiEndpointConfig(): OptionalAiEndpointConfig {
  try {
    const raw = window.localStorage.getItem(AI_ENDPOINT_KEY);
    if (!raw) return { endpointUrl: '' };
    const parsed = JSON.parse(raw) as Partial<OptionalAiEndpointConfig>;
    return {
      endpointUrl: typeof parsed.endpointUrl === 'string' ? parsed.endpointUrl : '',
    };
  } catch {
    return { endpointUrl: '' };
  }
}

export function saveAiEndpointConfig(config: OptionalAiEndpointConfig): void {
  try {
    window.localStorage.setItem(AI_ENDPOINT_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}
