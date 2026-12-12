import { describe, expect, it } from 'vitest';
import { isCorrect, isFull, placeTile, rightAt, unplaceTile } from './tile-order';

describe('tile-order', () => {
  it('placeTile fills the first empty slot', () => {
    expect(placeTile([null, null, null], 2)).toEqual([2, null, null]);
    expect(placeTile([2, null, 0], 1)).toEqual([2, 1, 0]);
  });
  it('placeTile is a no-op when full or the tile is already placed', () => {
    const full = [0, 1];
    expect(placeTile(full, 1)).toBe(full);
    const s = [0, null];
    expect(placeTile(s, 0)).toBe(s);
  });
  it('unplaceTile returns the tile to the tray (empties the slot)', () => {
    expect(unplaceTile([2, 1, 0], 1)).toEqual([2, null, 0]);
  });
  it('duplicate letters move by tray index', () => {
    const tiles = ['l', 'a', 'l'];
    let s = placeTile([null, null, null], 2);
    s = placeTile(s, 0);
    expect(s).toEqual([2, 0, null]);
    s = unplaceTile(s, 0);
    expect(s).toEqual([null, 0, null]);
    expect(s.includes(2)).toBe(false);
    expect(tiles[s[1]!]).toBe('l');
  });
  it('isFull only when no slot is empty', () => {
    expect(isFull([0, null])).toBe(false);
    expect(isFull([1, 0])).toBe(true);
  });
  it('isCorrect is positional by tile text (duplicates interchangeable)', () => {
    const tiles = ['t', 'a', 'c'];
    expect(isCorrect([2, 1, 0], ['c', 'a', 't'], tiles)).toBe(true);
    expect(isCorrect([0, 1, 2], ['c', 'a', 't'], tiles)).toBe(false);
    expect(isCorrect([2, 1, null], ['c', 'a', 't'], tiles)).toBe(false);
    const dup = ['o', 'o', 'z'];
    expect(isCorrect([2, 1, 0], ['z', 'o', 'o'], dup)).toBe(true);
    expect(isCorrect([2, 0, 1], ['z', 'o', 'o'], dup)).toBe(true);
  });
  it('rightAt checks one position', () => {
    const tiles = ['t', 'a', 'c'];
    expect(rightAt([0, 1, 2], ['c', 'a', 't'], tiles, 1)).toBe(true);
    expect(rightAt([0, 1, 2], ['c', 'a', 't'], tiles, 0)).toBe(false);
    expect(rightAt([null, 1, 2], ['c', 'a', 't'], tiles, 0)).toBe(false);
  });
});
