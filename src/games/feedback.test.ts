import { describe, expect, it } from 'vitest';
import { choiceClass, RESULT_DELAY_MS, reveal } from './feedback';

describe('reveal', () => {
  it('is correct when the chosen index is the answer', () => {
    expect(reveal(2, 2)).toBe('correct');
  });
  it('is wrong otherwise', () => {
    expect(reveal(2, 0)).toBe('wrong');
    expect(reveal(0, 3)).toBe('wrong');
  });
  it('delay is 900 ms', () => {
    expect(RESULT_DELAY_MS).toBe(900);
  });
});

describe('choiceClass', () => {
  it('is empty before any choice', () => {
    for (let i = 0; i < 4; i++) expect(choiceClass({ chosen: null, correct: 1 }, i)).toBe('');
  });
  it('correct choice glows and sparkles, others untouched', () => {
    const s = { chosen: 1, correct: 1 };
    expect(choiceClass(s, 1)).toBe('glow sparkle');
    expect(choiceClass(s, 0)).toBe('');
    expect(choiceClass(s, 2)).toBe('');
  });
  it('wrong choice dims, correct glows, rest untouched', () => {
    const s = { chosen: 3, correct: 1 };
    expect(choiceClass(s, 3)).toBe('dim');
    expect(choiceClass(s, 1)).toBe('glow');
    expect(choiceClass(s, 0)).toBe('');
  });
});
