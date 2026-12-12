import { describe, expect, it } from 'vitest';
import { allRight, letterMarks, revealLetters } from './type-word';

describe('type-word letters', () => {
  it('marks each typed letter right or wrong by position', () => {
    expect(letterMarks([], 'cat')).toEqual([]);
    expect(letterMarks(['c'], 'cat')).toEqual(['right']);
    expect(letterMarks(['c', 'o'], 'cat')).toEqual(['right', 'wrong']);
    expect(letterMarks(['k', 'a', 't'], 'cat')).toEqual(['wrong', 'right', 'right']);
  });
  it('compares in lowercase ("Monday" is typed m-o-n-d-a-y)', () => {
    expect(letterMarks(['m', 'o'], 'Monday')).toEqual(['right', 'right']);
    expect(allRight([...'monday'], 'Monday')).toBe(true);
  });
  it('allRight only when every slot is filled correctly', () => {
    expect(allRight(['c', 'a'], 'cat')).toBe(false);
    expect(allRight(['c', 'a', 't'], 'cat')).toBe(true);
    expect(allRight(['c', 'a', 'r'], 'cat')).toBe(false);
  });
  it('the reveal shows the word as written', () => {
    expect(revealLetters('Monday')).toEqual(['M', 'o', 'n', 'd', 'a', 'y']);
    expect(revealLetters('cat')).toEqual(['c', 'a', 't']);
  });
});
