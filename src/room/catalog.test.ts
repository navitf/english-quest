import { describe, expect, it } from 'vitest';
import { defaultPosition, nextUnlock, prize, PRIZES } from './catalog';

describe('prize catalog', () => {
  it('has 30 prizes, one every 10 stars up to 300', () => {
    expect(PRIZES).toHaveLength(30);
    expect(PRIZES.map((p) => p.costStars)).toEqual(Array.from({ length: 30 }, (_, i) => (i + 1) * 10));
  });

  it('has unique ids and keeps the original item ids', () => {
    const ids = PRIZES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['rug', 'lamp', 'plant', 'ball', 'books', 'bed', 'fishbowl', 'crown']) {
      expect(prize(id)?.kind, id).toBe('item');
    }
  });

  it('interleaves the three kinds in the brief order', () => {
    expect(PRIZES.map((p) => p.kind[0]).join('')).toBe('iipciipicipicipiicpiicpiicpiip');
    expect(PRIZES.filter((p) => p.kind === 'page').map((p) => (p.kind === 'page' ? p.wordId : ''))).toEqual([
      'cat', 'flower', 'dog', 'house', 'rabbit', 'tree', 'fox', 'cow',
    ]);
    const anchors = PRIZES.flatMap((p) => (p.kind === 'costume' ? [p.anchor] : []));
    expect(anchors).toEqual(['head', 'head', 'eyes', 'neck', 'head', 'hand']);
  });

  it('ends with a many-region cow page at 300 stars', () => {
    const last = PRIZES[PRIZES.length - 1];
    expect(last.id).toBe('page-cow');
    expect(last.costStars).toBe(300);
    expect(prize('page-star')).toBeUndefined();
  });

  it('the rug is a visible brown square, not the green one', () => {
    const rug = prize('rug');
    expect(rug?.kind === 'item' && rug.emoji).toBe('🟫');
    expect(rug?.kind === 'item' && rug.emoji).not.toBe('🟩');
  });

  it('nextUnlock returns the first affordable locked prize of any kind', () => {
    expect(nextUnlock(0, [])).toBeNull();
    expect(nextUnlock(10, [])?.id).toBe('rug');
    expect(nextUnlock(25, ['rug'])?.id).toBe('lamp');
    expect(nextUnlock(30, ['rug', 'lamp'])?.kind).toBe('page');
    expect(nextUnlock(40, ['rug', 'lamp', 'page-cat'])?.kind).toBe('costume');
    expect(nextUnlock(1000, PRIZES.map((p) => p.id))).toBeNull();
  });

  it('default positions stay inside the room for every placeable prize', () => {
    for (const p of PRIZES) {
      const { x, y } = defaultPosition(p.id);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(90);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(90);
    }
  });
});
