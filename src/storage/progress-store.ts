import { del, get, set } from 'idb-keyval';
import type { Content } from '../content/schema';
import type { ItemState } from '../engine/types';

export interface Progress {
  schema: 1;
  contentVersion: number;
  companion: { kind: 'cat' | 'dog' | 'bunny' | 'fox'; name: string } | null;
  currentLevel: number;
  round: number;
  items: Record<string, ItemState>;
  stars: number;
  unlocked: string[];
  room: Record<string, { x: number; y: number }>;
  playLog: Record<string, number>; // 'YYYY-MM-DD' -> ms played
  parentPin: string;
  /** Coloring: page id -> (region data-i -> hex colour). */
  art: Record<string, Record<string, string>>;
  /** The costume the companion wears (one at a time), or null. */
  costume: string | null;
}

const KEY = 'progress';
let persistRequested = false;

export function defaultProgress(contentVersion: number): Progress {
  return {
    schema: 1,
    contentVersion,
    companion: null,
    currentLevel: 1,
    round: 0,
    items: {},
    stars: 0,
    unlocked: [],
    room: {},
    playLog: {},
    parentPin: '1234',
    art: {},
    costume: null,
  };
}

export function migrate(p: Progress, content: Content): Progress {
  if ((p as { schema: unknown }).schema !== 1) throw new Error('Unsupported progress file');
  const maxLevel = Math.max(1, ...content.levels.map((l) => l.level));
  const merged: Progress = { ...defaultProgress(content.version), ...p };
  const level = Number.isFinite(merged.currentLevel) ? merged.currentLevel : 1;
  const art = merged.art;
  return {
    ...merged,
    art: art && typeof art === 'object' && !Array.isArray(art) ? art : {},
    costume: typeof merged.costume === 'string' ? merged.costume : null,
    contentVersion: content.version,
    currentLevel: Math.min(maxLevel, Math.max(1, level)),
  };
}

export async function loadProgress(content: Content): Promise<Progress> {
  if (!persistRequested) {
    persistRequested = true;
    try {
      if (typeof navigator !== 'undefined') void navigator.storage?.persist?.()?.catch?.(() => {});
    } catch {
      /* ignore */
    }
  }
  const stored = await get<Progress>(KEY);
  if (!stored) return defaultProgress(content.version);
  return migrate(stored, content);
}

export async function saveProgress(p: Progress): Promise<void> {
  await set(KEY, p);
}

export async function resetProgress(): Promise<void> {
  await del(KEY);
}

export function exportJson(p: Progress): string {
  return JSON.stringify(p, null, 2);
}

export function importJson(s: string, content: Content): Progress {
  const parsed = JSON.parse(s) as { schema?: unknown } | null;
  if (!parsed || typeof parsed !== 'object' || parsed.schema !== 1) {
    throw new Error('Unsupported progress file');
  }
  return migrate(parsed as Progress, content);
}
