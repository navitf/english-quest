import { describe, it, expect } from 'vitest';
import rawContent from '../content/content.json';
import type { Content } from '../content/schema';
import { isLevelComplete, levelItemIds } from './unlock';
import { newItem } from './srs';
import type { ItemState } from './types';
import type { ProgressView } from './scheduler';

const content = rawContent as Content;
// 10-item level (words only) so "8 of 10" is exactly the 80% boundary.
const tenWordContent: Content = {
  ...content,
  levels: [{ ...content.levels[0], patterns: [] }],
};

const withSolid = (ids: string[], solid: number): ProgressView => ({
  items: Object.fromEntries(
    ids.map((id, i): [string, ItemState] => [id, { ...newItem(id, 'word'), seen: true, strength: i < solid ? 0.7 : 0.69 }]),
  ),
  currentLevel: 1,
  round: 0,
});

describe('unlock', () => {
  it('levelItemIds lists word then pattern ids', () => {
    const l = content.levels[0];
    expect(levelItemIds(content, 1)).toEqual([...l.words.map((w) => w.id), ...l.patterns.map((p) => p.id)]);
    expect(levelItemIds(content, 99)).toEqual([]);
  });

  it('isLevelComplete true at 8 of 10 solid, false at 7', () => {
    const ids = levelItemIds(tenWordContent, 1);
    expect(ids).toHaveLength(10);
    expect(isLevelComplete(withSolid(ids, 8), tenWordContent, 1)).toBe(true);
    expect(isLevelComplete(withSolid(ids, 7), tenWordContent, 1)).toBe(false);
  });

  it('missing state counts as not solid', () => {
    const ids = levelItemIds(content, 1); // 11 ids: need 9
    expect(isLevelComplete(withSolid(ids.slice(0, 8), 8), content, 1)).toBe(false);
    expect(isLevelComplete(withSolid(ids.slice(0, 9), 9), content, 1)).toBe(true);
  });
});
