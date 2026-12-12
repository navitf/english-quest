import { describe, expect, it } from 'vitest';
import { guess, masked, status, type HangmanState } from './hangman';

const start = (word: string): HangmanState => ({ word, guessed: new Set(), misses: 0, maxMisses: 6 });
const play = (s: HangmanState, letters: string) => [...letters].reduce(guess, s);

describe('hangman', () => {
  it("guessing 'e' in 'sheep' reveals both e's", () => {
    const s = guess(start('sheep'), 'e');
    expect(masked(s)).toEqual(['_', '_', 'e', 'e', '_']);
    expect(s.misses).toBe(0);
  });

  it('repeat guess does not add a miss', () => {
    const s = play(start('cat'), 'zz');
    expect(s.misses).toBe(1);
    const t = play(start('cat'), 'aa');
    expect(t.misses).toBe(0);
  });

  it('six misses → lost', () => {
    const s = play(start('cat'), 'bdefgh');
    expect(s.misses).toBe(6);
    expect(status(s)).toBe('lost');
    expect(status(play(start('cat'), 'bdefg'))).toBe('playing');
  });

  it('all letters → won', () => {
    const s = play(start('sheep'), 'shep');
    expect(status(s)).toBe('won');
    expect(masked(s)).toEqual(['s', 'h', 'e', 'e', 'p']);
  });

  it('masked length equals word length', () => {
    for (const w of ['a', 'cat', 'sheep', 'elephant']) expect(masked(start(w))).toHaveLength(w.length);
  });

  it('guess ignores non-letter input', () => {
    const s = start('cat');
    for (const ch of ['1', ' ', '-', '', 'ab']) {
      const t = guess(s, ch);
      expect(t.misses).toBe(0);
      expect(t.guessed.size).toBe(0);
    }
    expect(masked(guess(s, 'C'))).toEqual(['c', '_', '_']);
  });
});
