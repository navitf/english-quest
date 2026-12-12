import { describe, expect, it } from 'vitest';
import content from '../content/content.json';
import type { Content } from '../content/schema';
import { sentencesFor } from './sentences';

const c = content as unknown as Content;
const pat = (id: string) => c.levels.flatMap((l) => l.patterns).find((p) => p.id === id)!;
const all = (id: string, max = 9) => sentencesFor(pat(id), c, max);
const find = (id: string, text: string) => all(id).find((s) => s.text === text);

describe('sentencesFor', () => {
  it('It is a cat / זה חתול', () => {
    const s = find('p1-it-is-a', 'It is a cat.')!;
    expect(s.he).toBe('זה חתול');
    expect(s.en).toEqual(['It', 'is', 'a', 'cat']);
    expect(s.wordIds).toEqual(['cat']);
  });
  it('It is a bird / זאת ציפור', () => {
    expect(find('p1-it-is-a', 'It is a bird.')!.he).toBe('זאת ציפור');
  });
  it('The cow is red / הפרה היא אדומה with tint', () => {
    const s = find('p2-the-noun-is-color', 'The cow is red.')!;
    expect(s.he).toBe('הפרה היא אדומה');
    expect(s.cue.tint).toBe('#d62828');
    expect(s.wordIds).toEqual(['cow', 'red']);
  });
  it('masculine noun uses masculine adjective', () => {
    expect(find('p2-the-noun-is-color', 'The cat is red.')!.he).toBe('החתול הוא אדום');
  });
  it('irregular plural: I like fish', () => {
    const s = find('p3-i-have-i-like', 'I like fish.')!;
    expect(s).toBeDefined();
    expect(s.he).toBe('אני אוהבת דגים');
    expect(s.cue.count).toBe(3);
    expect(all('p3-i-have-i-like').some((x) => x.text.includes('fishs'))).toBe(false);
  });
  it('I like apples / אני אוהבת תפוחים with count 3', () => {
    const s = find('p3-i-have-i-like', 'I like apples.')!;
    expect(s.he).toBe('אני אוהבת תפוחים');
    expect(s.cue.count).toBe(3);
  });
  it('likesSingular nouns stay singular in "I like": I like pizza / אני אוהבת פיצה', () => {
    for (const [en, he] of [
      ['pizza', 'פיצה'],
      ['cake', 'עוגה'],
    ]) {
      const s = find('p3-i-have-i-like', `I like ${en}.`)!;
      expect(s, en).toBeDefined();
      expect(s.he).toBe(`אני אוהבת ${he}`);
      expect(s.cue.count).toBeUndefined();
    }
    expect(find('p3-i-have-i-like', 'I like pizzas.')).toBeUndefined();
    expect(find('p3-i-have-i-like', 'I have a pizza.')!.he).toBe('יש לי פיצה');
  });
  it('uncountable excluded from countable template but allowed with +s', () => {
    expect(find('p3-i-have-i-like', 'I have a milk.')).toBeUndefined();
    const s = find('p3-i-have-i-like', 'I like milk.')!;
    expect(s.he).toBe('אני אוהבת חלב');
    expect(s.cue.count).toBeUndefined();
  });
  it('uses "an" before vowel-initial nouns', () => {
    const a = find('p3-i-have-i-like', 'I have an apple.')!;
    expect(a.he).toBe('יש לי תפוח');
    expect(a.en).toEqual(['I', 'have', 'an', 'apple']);
    const e = find('p1-it-is-a', 'It is an egg.')!;
    expect(e.he).toBe('זאת ביצה');
  });
  it('never generates "a" before a vowel-initial word', () => {
    for (const p of c.levels.flatMap((l) => l.patterns)) {
      for (const s of sentencesFor(p, c, 3)) {
        s.en.forEach((tok, i) => {
          if (tok === 'a') expect(s.en[i + 1]).not.toMatch(/^[aeiou]/i);
        });
      }
    }
  });
  it('only uses words with level <= maxLevel', () => {
    expect(sentencesFor(pat('p2-the-noun-is-color'), c, 1)).toEqual([]);
    const ids = new Set(all('p3-i-have-i-like', 2).flatMap((s) => s.wordIds));
    expect(ids.has('apple')).toBe(false);
    expect(ids.has('cat')).toBe(true);
  });
});
