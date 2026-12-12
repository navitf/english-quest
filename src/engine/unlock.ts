import type { Content } from '../content/schema';
import type { ProgressView } from './scheduler';

export const SOLID = 0.7;
const COMPLETE_FRACTION = 0.8;

/** Word ids then pattern ids of a level (no spelling ids). */
export function levelItemIds(content: Content, level: number): string[] {
  const l = content.levels.find((x) => x.level === level);
  if (!l) return [];
  return [...l.words.map((w) => w.id), ...l.patterns.map((p) => p.id)];
}

/**
 * True when every word/pattern of the level has been seen (introduced) and at least 80% of them
 * are solid (strength >= 0.7). Missing state is neither seen nor solid.
 */
export function isLevelComplete(p: ProgressView, content: Content, level: number): boolean {
  const ids = levelItemIds(content, level);
  if (ids.length === 0) return false;
  if (!ids.every((id) => p.items[id]?.seen === true)) return false;
  const solid = ids.filter((id) => (p.items[id]?.strength ?? 0) >= SOLID).length;
  return solid >= COMPLETE_FRACTION * ids.length;
}
