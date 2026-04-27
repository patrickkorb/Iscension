import type { PersistedEdge, PersistedNode } from '@/types';

const STORAGE_KEY = 'iscension-blocks';

export function saveBlocks(nodes: PersistedNode[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nodes));
  } catch {
    // ignore storage errors
  }
}

export function loadBlocks(): PersistedNode[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PersistedNode[];
  } catch {
    return [];
  }
}

const EDGES_KEY = 'iscension-edges';

export function saveEdges(edges: PersistedEdge[]): void {
  try {
    localStorage.setItem(EDGES_KEY, JSON.stringify(edges));
  } catch {
    // ignore
  }
}

export function loadEdges(): PersistedEdge[] {
  try {
    const raw = localStorage.getItem(EDGES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PersistedEdge[];
  } catch {
    return [];
  }
}

const DAILY_KEY_PREFIX = 'iscension-daily';

export function loadDailyCompletions(dateKey: string): string[] {
  try {
    const raw = localStorage.getItem(`${DAILY_KEY_PREFIX}-${dateKey}`);
    if (!raw) return [];
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}

export function saveDailyCompletions(dateKey: string, ids: string[]): void {
  try {
    localStorage.setItem(`${DAILY_KEY_PREFIX}-${dateKey}`, JSON.stringify(ids));
  } catch {}
}

export function getContrastColor(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55 ? '#1a1a1a' : '#ffffff';
}
