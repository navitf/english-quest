import { describe, expect, it } from 'vitest';
import { flip, hide, isSolved, maxMismatches, mismatches, newBoard } from './memory';

// cards 0,3 = cat; 1,4 = dog; 2,5 = red
const board = () => newBoard(['cat', 'dog', 'red', 'cat', 'dog', 'red']);

describe('memory', () => {
  it('starts face down, unsolved, no mismatches', () => {
    const s = board();
    expect(s.up).toEqual([]);
    expect(s.matched).toEqual([]);
    expect(isSolved(s)).toBe(false);
    expect(mismatches(s)).toBe(0);
  });
  it('a matching pair stays face up as matched', () => {
    const s = flip(flip(board(), 0), 3);
    expect(s.matched.sort()).toEqual([0, 3]);
    expect(s.up).toEqual([]);
    expect(mismatches(s)).toBe(0);
  });
  it('a mismatch counts once, stays up until hide, and blocks a third flip', () => {
    const s = flip(flip(board(), 0), 1);
    expect(s.up).toEqual([0, 1]);
    expect(mismatches(s)).toBe(1);
    expect(flip(s, 2)).toBe(s);
    const h = hide(s);
    expect(h.up).toEqual([]);
    expect(mismatches(h)).toBe(1);
  });
  it('flipping a matched or already-up card is a no-op', () => {
    const one = flip(board(), 0);
    expect(flip(one, 0)).toBe(one);
    const m = flip(one, 3);
    expect(flip(m, 0)).toBe(m);
    expect(flip(m, 3)).toBe(m);
  });
  it('solved when every card is matched', () => {
    let s = board();
    for (const [a, b] of [[0, 3], [1, 4], [2, 5]]) s = flip(flip(s, a), b);
    expect(isSolved(s)).toBe(true);
    expect(mismatches(s)).toBe(0);
  });
  it('does not mutate the previous state', () => {
    const s = board();
    const before = JSON.stringify(s);
    flip(flip(s, 0), 1);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('memory grading', () => {
  it('allows pairs - 1 mismatches: 2 for 3 pairs, 3 for 4 pairs', () => {
    expect(maxMismatches(3)).toBe(2);
    expect(maxMismatches(4)).toBe(3);
  });
});
