import { describe, expect, it } from 'vitest';
import content from '../content/content.json';
import type { Content, Word } from '../content/schema';
import { seeded } from './rng';
import type { Slot } from './scheduler';
import { introFor } from '../screens/Introduce';
import { buildTask, wordGloss } from './task-builder';
import { heDef, sentencesFor } from './sentences';
import { NoStoryError } from './stories';
import { CONFUSABLE, samePicture } from './word-rules';

const c = content as unknown as Content;
const ids = c.levels.flatMap((l) => l.words).map((w) => w.id);
const seen = new Set(ids);
const slot = (over: Partial<Slot>): Slot => ({
  itemId: 'cat', kind: 'word', mode: 0, game: 'picture-match', introduce: false, ...over,
});

describe('buildTask', () => {
  it('picture-match mode 0 has 3 choices, 1 correct', () => {
    const t = buildTask(slot({ mode: 0 }), c, seen, seeded(1), true);
    if (t.game !== 'picture-match') throw new Error();
    expect(t.choices).toHaveLength(3);
    expect(t.choices[t.answer].image).toBe(t.word.image);
    expect(t.choices.filter((x) => x.image === t.word.image)).toHaveLength(1);
  });
  it('mode 1 has 4', () => {
    const t = buildTask(slot({ mode: 1 }), c, seen, seeded(1), true);
    if (t.game !== 'picture-match') throw new Error();
    expect(t.choices).toHaveLength(4);
  });
  it('distractors never equal the answer', () => {
    for (let s = 0; s < 50; s++) {
      const t = buildTask(slot({ itemId: 'red', mode: 2, game: 'word-match' }), c, seen, seeded(s), true);
      if (t.game !== 'word-match') throw new Error();
      expect(t.choices.filter((x) => x === 'red')).toHaveLength(1);
      expect(t.choices[t.answer]).toBe('red');
      expect(new Set(t.choices).size).toBe(4);
      expect(t.showPicture).toBe(false);
    }
  });
  it('hear-and-tap has exactly one correct object', () => {
    for (let s = 0; s < 30; s++) {
      for (const id of ['cat', 'apple', 'red']) {
        const t = buildTask(slot({ itemId: id, game: 'hear-and-tap', mode: (s % 3) as 0 | 1 | 2 }), c, seen, seeded(s), true);
        if (t.game !== 'hear-and-tap') throw new Error();
        expect(t.objects.filter((o) => o.correct)).toHaveLength(1);
        expect(t.objects.length).toBeGreaterThanOrEqual(4);
        expect(t.objects.length).toBeLessThanOrEqual(6);
      }
    }
  });
  it('hear-and-tap at level 2 produces a tinted correct object and never a distractor identical in both image and tint', () => {
    for (let s = 0; s < 30; s++) {
      const t = buildTask(slot({ itemId: 'apple', game: 'hear-and-tap', mode: 1 }), c, seen, seeded(s), true);
      if (t.game !== 'hear-and-tap') throw new Error();
      const right = t.objects.find((o) => o.correct)!.cue;
      expect(right.tint).toBeTruthy();
      expect(t.sentence).toMatch(/^Tap the \w+ apple\.$/);
      for (const o of t.objects.filter((x) => !x.correct))
        expect(o.cue.image === right.image && o.cue.tint === right.tint).toBe(false);
    }
  });
  it('build-sentence tiles are a permutation of sentence.en and never already in order', () => {
    for (let s = 0; s < 50; s++) {
      const t = buildTask(slot({ itemId: 'p1-it-is-a', kind: 'pattern', game: 'build-sentence' }), c, seen, seeded(s), true);
      if (t.game !== 'build-sentence') throw new Error();
      expect([...t.tiles].sort()).toEqual([...t.sentence.en].sort());
      expect(t.tiles).not.toEqual(t.sentence.en);
    }
  });
  it('build-sentence prefers sentences whose words are all seen', () => {
    for (let s = 0; s < 20; s++) {
      const t = buildTask(slot({ itemId: 'p1-it-is-a', kind: 'pattern', game: 'build-sentence' }), c, new Set(['cat', 'dog']), seeded(s), true);
      if (t.game !== 'build-sentence') throw new Error();
      expect(t.sentence.wordIds.every((w) => ['cat', 'dog'].includes(w))).toBe(true);
    }
  });
  it('balloon-hangman word is lowercase letters', () => {
    const t = buildTask(slot({ itemId: 'spell:banana', kind: 'spelling', game: 'balloon-hangman' }), c, seen, seeded(1), true);
    if (t.game !== 'balloon-hangman') throw new Error();
    expect(t.word.en).toMatch(/^[a-z]+$/);
    expect(t.maxMisses).toBe(6);
  });
  it('unscramble letters are a shuffled permutation of the word, never in order', () => {
    const stub = { ...c.levels[0].words[0], id: 'zz-up', en: 'up', he: 'למעלה', pos: 'adj' as const };
    const withStub: Content = { ...c, levels: [{ ...c.levels[0], words: [...c.levels[0].words, stub] }, ...c.levels.slice(1)] };
    for (const id of ['cat', 'banana', 'zz-up', 'run']) {
      for (let s = 0; s < 20; s++) {
        const t = buildTask(slot({ itemId: `spell:${id}`, kind: 'spelling', game: 'unscramble' }), withStub, seen, seeded(s), true);
        if (t.game !== 'unscramble') throw new Error();
        expect(t.itemId).toBe(`spell:${id}`);
        expect(t.word.id).toBe(id);
        expect(t.cue).toEqual({ image: t.word.image });
        expect([...t.letters].sort()).toEqual(t.word.en.split('').sort());
        expect(t.letters.join('')).not.toBe(t.word.en);
        expect(t.he).toBe(wordGloss(t.word));
      }
    }
  });
  it('unscramble glosses verbs by the infinitive', () => {
    const t = buildTask(slot({ itemId: 'spell:run', kind: 'spelling', game: 'unscramble' }), c, seen, seeded(1), true);
    if (t.game !== 'unscramble') throw new Error();
    expect(t.he).toBe('לרוץ');
  });
  it('buildTask throws on an unknown id', () => {
    expect(() => buildTask(slot({ itemId: 'nope' }), c, seen, seeded(1), true)).toThrow(/nope/);
    expect(() => buildTask(slot({ itemId: 'spell:nope', game: 'balloon-hangman' }), c, seen, seeded(1), true)).toThrow(/nope/);
    expect(() => buildTask(slot({ itemId: 'spell:nope', game: 'unscramble' }), c, seen, seeded(1), true)).toThrow(/nope/);
    expect(() => buildTask(slot({ itemId: 'pnope', game: 'build-sentence' }), c, seen, seeded(1), true)).toThrow(/pnope/);
  });

  it('hear-and-tap with no seen adjective falls back to the plain noun form', () => {
    const nounsOnly = new Set(ids.filter((id) => c.levels.flatMap((l) => l.words).find((w) => w.id === id)!.pos === 'noun'));
    for (let s = 0; s < 20; s++) {
      const t = buildTask(slot({ itemId: 'apple', game: 'hear-and-tap', mode: 1 }), c, nounsOnly, seeded(s), true);
      if (t.game !== 'hear-and-tap') throw new Error();
      expect(t.sentence).toBe('Tap the apple.');
      expect(t.objects.some((o) => o.cue.tint)).toBe(false);
      expect(t.objects.filter((o) => o.correct)).toHaveLength(1);
    }
  });
  it('hear-and-tap tints only with a seen adjective', () => {
    const nouns = ids.filter((id) => c.levels.flatMap((l) => l.words).find((w) => w.id === id)!.pos === 'noun');
    const one = new Set([...nouns, 'red']);
    const red = c.levels.flatMap((l) => l.words).find((w) => w.id === 'red')!.image.replace('swatch:', '');
    for (let s = 0; s < 20; s++) {
      const t = buildTask(slot({ itemId: 'apple', game: 'hear-and-tap', mode: 1 }), c, one, seeded(s), true);
      if (t.game !== 'hear-and-tap') throw new Error();
      expect(t.sentence).toBe('Tap the red apple.');
      expect(t.objects.find((o) => o.correct)!.cue.tint).toBe(red);
    }
  });

  it('word-match Mode C hides the picture only when audio is available', () => {
    const t = buildTask(slot({ itemId: 'cat', mode: 2, game: 'word-match' }), c, seen, seeded(1), true);
    const u = buildTask(slot({ itemId: 'cat', mode: 2, game: 'word-match' }), c, seen, seeded(1), false);
    if (t.game !== 'word-match' || u.game !== 'word-match') throw new Error();
    expect(t.showPicture).toBe(false);
    expect(u.showPicture).toBe(true);
    const b = buildTask(slot({ itemId: 'cat', mode: 1, game: 'word-match' }), c, seen, seeded(1), true);
    if (b.game !== 'word-match') throw new Error();
    expect(b.showPicture).toBe(true);
  });

  it('hear-and-tap never tints with white', () => {
    const white = c.levels.flatMap((l) => l.words).find((w) => w.id === 'white')!.image.replace('swatch:', '');
    for (let s = 0; s < 60; s++) {
      const t = buildTask(slot({ itemId: 'apple', game: 'hear-and-tap', mode: 1 }), c, seen, seeded(s), true);
      if (t.game !== 'hear-and-tap') throw new Error();
      expect(t.sentence).not.toMatch(/white/);
      for (const o of t.objects) expect(o.cue.tint).not.toBe(white);
    }
    const onlyWhite = new Set(['apple', 'cat', 'white']);
    const t = buildTask(slot({ itemId: 'apple', game: 'hear-and-tap', mode: 1 }), c, onlyWhite, seeded(1), true);
    if (t.game !== 'hear-and-tap') throw new Error();
    expect(t.sentence).toBe('Tap the apple.');
  });

  it('hear-and-tap for a verb: "Find …ing!", one correct object (the verb image), verb distractors', () => {
    const words = c.levels.flatMap((l) => l.words);
    const verbImages = new Set(words.filter((w) => w.pos === 'verb').map((w) => w.image));
    for (let s = 0; s < 30; s++) {
      for (const id of ['run', 'dance', 'walk']) {
        const verb = words.find((w) => w.id === id)!;
        const t = buildTask(slot({ itemId: id, game: 'hear-and-tap', mode: (s % 3) as 0 | 1 | 2 }), c, seen, seeded(s), true);
        if (t.game !== 'hear-and-tap') throw new Error();
        expect(t.sentence).toBe(`Find ${verb.enIng}!`);
        expect(t.speak).toBe(t.sentence);
        expect(t.he).toBe(`מצאי: ${verb.heInf}`);
        expect(t.objects.filter((o) => o.correct)).toHaveLength(1);
        expect(t.objects.find((o) => o.correct)!.cue.image).toBe(verb.image);
        expect(t.objects.length).toBeGreaterThanOrEqual(4);
        expect(t.objects.length).toBeLessThanOrEqual(6);
        for (const o of t.objects) expect(verbImages.has(o.cue.image)).toBe(true);
        expect(new Set(t.objects.map((o) => o.cue.image)).size).toBe(t.objects.length);
      }
    }
  });
  it('picture-match and hangman work on verbs (base form)', () => {
    const t = buildTask(slot({ itemId: 'swim', mode: 1 }), c, seen, seeded(3), true);
    if (t.game !== 'picture-match') throw new Error();
    expect(t.word.en).toBe('swim');
    expect(t.choices).toHaveLength(4);
    expect(t.choices.filter((x) => x.image === t.word.image)).toHaveLength(1);
    const h = buildTask(slot({ itemId: 'spell:climb', kind: 'spelling', game: 'balloon-hangman' }), c, seen, seeded(1), true);
    if (h.game !== 'balloon-hangman') throw new Error();
    expect(h.word.en).toBe('climb');
  });
  it('build-sentence works for the verb patterns', () => {
    for (const id of ['p4-he-she-likes', 'p5-can', 'p6-is-ing', 'p7-yesterday']) {
      for (let s = 0; s < 10; s++) {
        const t = buildTask(slot({ itemId: id, kind: 'pattern', game: 'build-sentence' }), c, seen, seeded(s), true);
        if (t.game !== 'build-sentence') throw new Error();
        expect([...t.tiles].sort()).toEqual([...t.sentence.en].sort());
        expect(t.tiles).not.toEqual(t.sentence.en);
      }
    }
  });

  it('hear-and-tap never tints people or uncountables', () => {
    const words = c.levels.flatMap((l) => l.words);
    const people = words.filter((w) => w.tags?.includes('person')).map((w) => w.id);
    const adjs = words.filter((w) => w.pos === 'adj');
    const peopleAndAdjs = new Set([...people, ...adjs.map((w) => w.id)]);
    for (let s = 0; s < 20; s++) {
      for (const id of people) {
        const t = buildTask(slot({ itemId: id, game: 'hear-and-tap', mode: (s % 3) as 0 | 1 | 2 }), c, peopleAndAdjs, seeded(s), true);
        if (t.game !== 'hear-and-tap') throw new Error();
        expect(t.objects.some((o) => o.cue.tint), id).toBe(false);
        for (const a of adjs) expect(t.sentence.split(/\W+/), id).not.toContain(a.en);
        expect(t.sentence).toBe(`Tap the ${id}.`);
      }
      for (const id of ['sun', 'rain', 'milk']) {
        const t = buildTask(slot({ itemId: id, game: 'hear-and-tap', mode: 1 }), c, seen, seeded(s), true);
        if (t.game !== 'hear-and-tap') throw new Error();
        expect(t.objects.some((o) => o.cue.tint), id).toBe(false);
      }
    }
    const noTint = new Set(words.filter((w) => w.tags?.includes('person') || w.countable === false).map((w) => w.image));
    for (let s = 0; s < 40; s++) {
      for (const id of ['apple', 'tree']) {
        const t = buildTask(slot({ itemId: id, game: 'hear-and-tap', mode: 1 }), c, seen, seeded(s), true);
        if (t.game !== 'hear-and-tap') throw new Error();
        for (const o of t.objects) if (o.cue.tint) expect(noTint.has(o.cue.image), o.cue.image).toBe(false);
      }
    }
  });
  it('verbs are glossed alone by their infinitive', () => {
    const run = c.levels.flatMap((l) => l.words).find((w) => w.id === 'run')!;
    expect(wordGloss(run)).toBe('לרוץ');
    const t = buildTask(slot({ itemId: 'run', mode: 1 }), c, seen, seeded(1), true);
    if (t.game !== 'picture-match') throw new Error();
    expect(t.he).toBe('לרוץ');
    const w = buildTask(slot({ itemId: 'run', mode: 1, game: 'word-match' }), c, seen, seeded(1), true);
    if (w.game !== 'word-match') throw new Error();
    expect(w.he).toBe('לרוץ');
    const h = buildTask(slot({ itemId: 'spell:run', kind: 'spelling', game: 'balloon-hangman' }), c, seen, seeded(1), true);
    if (h.game !== 'balloon-hangman') throw new Error();
    expect(h.he).toBe('לרוץ');
    expect(introFor(slot({ itemId: 'run', introduce: true }), c, seen).he).toBe('לרוץ');
    expect(wordGloss(c.levels[0].words[0])).toBe(c.levels[0].words[0].he);
  });

  describe('capitalised day words (fixture level 8)', () => {
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const days: Word[] = names.map((en, i) => ({
      id: `fx-${en.toLowerCase()}`, en, he: `יום ${i + 1}`, pos: 'noun', gender: 'm', countable: false, tags: ['day'], image: `cal:${i + 1}`, level: 8,
    }));
    const fx: Content = {
      ...c,
      levels: [...c.levels.filter((l) => l.level <= 7), { level: 8, name: 'Days', games: [], words: days, patterns: [] }],
    };
    it('unscramble letters are lowercase', () => {
      for (let s = 0; s < 10; s++) {
        const t = buildTask(slot({ itemId: 'spell:fx-monday', kind: 'spelling', game: 'unscramble' }), fx, seen, seeded(s), true);
        if (t.game !== 'unscramble') throw new Error();
        expect([...t.letters].sort()).toEqual('monday'.split('').sort());
        expect(t.letters.join('')).not.toBe('monday');
      }
    });
    it('hear-and-tap for a day: "Find Monday!", calendar cards of other days, one correct', () => {
      for (let s = 0; s < 20; s++) {
        const mode = (s % 3) as 0 | 1 | 2;
        const t = buildTask(slot({ itemId: 'fx-monday', game: 'hear-and-tap', mode }), fx, seen, seeded(s), true);
        if (t.game !== 'hear-and-tap') throw new Error();
        expect(t.sentence).toBe('Find Monday!');
        expect(t.speak).toBe('Find Monday!');
        expect(t.he).toBe('מצאי: יום 2');
        expect(t.objects).toHaveLength(mode === 0 ? 4 : 5);
        expect(t.objects.filter((o) => o.correct)).toHaveLength(1);
        expect(t.objects.find((o) => o.correct)!.cue).toEqual({ image: 'cal:2' });
        for (const o of t.objects) expect(o.cue.image).toMatch(/^cal:[1-7]$/);
        expect(new Set(t.objects.map((o) => o.cue.image)).size).toBe(t.objects.length);
      }
    });
  });

  it('hear-and-tap for today: "Find today!" over day/time pictures, one correct', () => {
    const words = c.levels.flatMap((l) => l.words);
    const dayOrTime = new Set(words.filter((w) => w.tags?.some((t) => t === 'day' || t === 'time')).map((w) => w.image));
    for (let s = 0; s < 20; s++) {
      const t = buildTask(slot({ itemId: 'today', game: 'hear-and-tap', mode: (s % 3) as 0 | 1 | 2 }), c, seen, seeded(s), true);
      if (t.game !== 'hear-and-tap') throw new Error();
      expect(t.sentence).toBe('Find today!');
      expect(t.he).toBe('מצאי: היום');
      expect(t.objects.filter((o) => o.correct)).toHaveLength(1);
      expect(t.objects.find((o) => o.correct)!.cue.image).toBe('emoji:1f4c5');
      for (const o of t.objects) expect(dayOrTime.has(o.cue.image), o.cue.image).toBe(true);
    }
  });
  it('hangman and unscramble for Monday work in lowercase', () => {
    const h = buildTask(slot({ itemId: 'spell:monday', kind: 'spelling', game: 'balloon-hangman' }), c, seen, seeded(1), true);
    if (h.game !== 'balloon-hangman') throw new Error();
    expect(h.word.en).toBe('Monday');
    expect(h.cue).toEqual({ image: 'cal:2' });
    expect(h.he).toBe('יום שני');
    for (let s = 0; s < 10; s++) {
      const t = buildTask(slot({ itemId: 'spell:monday', kind: 'spelling', game: 'unscramble' }), c, seen, seeded(s), true);
      if (t.game !== 'unscramble') throw new Error();
      for (const ch of t.letters) expect(ch).toMatch(/^[a-z]$/);
      expect([...t.letters].sort()).toEqual('monday'.split('').sort());
    }
  });
  it('hear-and-tap for Monday: "Find Monday!" over calendar cards, one correct', () => {
    for (let s = 0; s < 20; s++) {
      const t = buildTask(slot({ itemId: 'monday', game: 'hear-and-tap', mode: (s % 3) as 0 | 1 | 2 }), c, seen, seeded(s), true);
      if (t.game !== 'hear-and-tap') throw new Error();
      expect(t.sentence).toBe('Find Monday!');
      expect(t.he).toBe('מצאי: יום שני');
      expect(t.objects.filter((o) => o.correct)).toHaveLength(1);
      expect(t.objects.find((o) => o.correct)!.cue.image).toBe('cal:2');
      for (const o of t.objects) expect(o.cue.image).toMatch(/^cal:[1-7]$/);
    }
  });
  it('build-sentence works for the level 8-9 patterns (7-8 tiles for p9)', () => {
    for (const id of ['p8-on-day-i', 'p9-adj-subj-ing-place', 'p9-yesterday-place']) {
      for (let s = 0; s < 10; s++) {
        const t = buildTask(slot({ itemId: id, kind: 'pattern', game: 'build-sentence' }), c, seen, seeded(s), true);
        if (t.game !== 'build-sentence') throw new Error();
        expect([...t.tiles].sort()).toEqual([...t.sentence.en].sort());
        expect(t.tiles).not.toEqual(t.sentence.en);
        if (id.startsWith('p9')) expect(t.tiles.length).toBeGreaterThanOrEqual(7);
      }
    }
  });

  describe('sentence-pick', () => {
    const patterns = c.levels.flatMap((l) => l.patterns);
    it('3 distinct choices, exactly one is the sentence, distractors change one slot of the same template', () => {
      for (const p of patterns) {
        const sentences = sentencesFor(p, c, p.level);
        const byText = new Map(sentences.map((x) => [x.text, x]));
        for (let s = 0; s < 8; s++) {
          const t = buildTask(slot({ itemId: p.id, kind: 'pattern', game: 'sentence-pick', mode: (s % 3) as 0 | 1 | 2 }), c, seen, seeded(s), true);
          if (t.game !== 'sentence-pick') throw new Error();
          expect(t.choices, p.id).toHaveLength(3);
          expect(new Set(t.choices).size, p.id).toBe(3);
          expect(t.choices.filter((x) => x === t.sentence.text), p.id).toHaveLength(1);
          expect(t.choices[t.answer]).toBe(t.sentence.text);
          expect(t.speak).toBe(t.sentence.text);
          expect(t.he).toBe(t.sentence.he);
          for (const [i, text] of t.choices.entries()) {
            if (i === t.answer) continue;
            const d = byText.get(text)!;
            expect(d, `${p.id}: ${text}`).toBeDefined();
            expect(d.templateIndex, text).toBe(t.sentence.templateIndex);
            const diff = d.wordIds.filter((w, k) => w !== t.sentence.wordIds[k]);
            expect(diff, `${t.sentence.text} vs ${text}`).toHaveLength(1);
          }
        }
      }
    });
    it('distractors never change the pictured word: p8 choices share the day, p9 choices share the place', () => {
      const words = c.levels.flatMap((l) => l.words);
      const shared: [string, string][] = [
        ['p8-on-day-i', 'day'],
        ['p9-adj-subj-ing-place', 'place'],
        ['p9-yesterday-place', 'place'],
      ];
      for (const [id, tag] of shared) {
        for (let s = 0; s < 15; s++) {
          const t = buildTask(slot({ itemId: id, kind: 'pattern', game: 'sentence-pick', mode: (s % 3) as 0 | 1 | 2 }), c, seen, seeded(s), true);
          if (t.game !== 'sentence-pick') throw new Error();
          const pictured = words.find((w) => t.sentence.wordIds.includes(w.id) && w.tags?.includes(tag))!;
          expect(t.sentence.cue.image).toBe(pictured.image);
          for (const text of t.choices) expect(text.split(/[ .]/), text).toContain(pictured.en);
        }
      }
    });
    it('distractors change VERB first (p5-p9), then SUBJ (p4), never the cue word when another slot exists', () => {
      const words = c.levels.flatMap((l) => l.words);
      const pos = (id: string) => words.find((w) => w.id === id)!;
      // p4: SUBJ (the NOUN is pictured); p5: SUBJ (the VERB is pictured); p8/p9: VERB first.
      // (When fewer than two verbs fit, e.g. "Yesterday the dog …", the next distractor may change SUBJ.)
      const expectChanged: [string, (id: string) => boolean, number][] = [
        ['p4-he-she-likes', (id) => pos(id).tags?.includes('person') === true, 2],
        ['p5-can', (id) => pos(id).pos === 'noun', 2],
        ['p8-on-day-i', (id) => pos(id).pos === 'verb', 2],
        ['p9-adj-subj-ing-place', (id) => pos(id).pos === 'verb', 1],
        ['p9-yesterday-place', (id) => pos(id).pos === 'verb', 1],
      ];
      for (const [id, ok, atLeast] of expectChanged) {
        const p = patterns.find((x) => x.id === id)!;
        const byText = new Map(sentencesFor(p, c, p.level).map((x) => [x.text, x]));
        for (let s = 0; s < 10; s++) {
          const t = buildTask(slot({ itemId: id, kind: 'pattern', game: 'sentence-pick' }), c, seen, seeded(s), true);
          if (t.game !== 'sentence-pick') throw new Error();
          let hits = 0;
          for (const text of t.choices.filter((x) => x !== t.sentence.text)) {
            const d = byText.get(text)!;
            const k = d.wordIds.findIndex((w, j) => w !== t.sentence.wordIds[j]);
            expect(d.slots[k], `${id}: ${text}`).not.toBe(t.sentence.cueSlot);
            if (ok(d.wordIds[k])) hits++;
          }
          expect(hits, `${id}: ${t.choices.join(' | ')}`).toBeGreaterThanOrEqual(atLeast);
        }
      }
    });
    it('answer position varies with the seed', () => {
      const at = new Set<number>();
      for (let s = 0; s < 30; s++) {
        const t = buildTask(slot({ itemId: 'p1-it-is-a', kind: 'pattern', game: 'sentence-pick' }), c, seen, seeded(s), true);
        if (t.game !== 'sentence-pick') throw new Error();
        at.add(t.answer);
      }
      expect(at.size).toBe(3);
    });
  });
  it('sentence-pick cue carries no tint (p2 would show the colour)', () => {
    for (let s = 0; s < 10; s++) {
      const t = buildTask(slot({ itemId: 'p2-the-noun-is-color', kind: 'pattern', game: 'sentence-pick' }), c, seen, seeded(s), true);
      if (t.game !== 'sentence-pick') throw new Error();
      expect(t.sentence.cue.tint).toBeUndefined();
      const b = buildTask(slot({ itemId: 'p2-the-noun-is-color', kind: 'pattern', game: 'build-sentence' }), c, seen, seeded(s), true);
      if (b.game !== 'build-sentence') throw new Error();
      expect(b.sentence.cue.tint).toBeTruthy();
    }
  });
  it('hear-and-tap never tints places', () => {
    const places = new Set(c.levels.flatMap((l) => l.words).filter((w) => w.tags?.includes('place')).map((w) => w.image));
    for (let s = 0; s < 30; s++) {
      for (const id of ['park', 'farm', 'apple', 'tree']) {
        const t = buildTask(slot({ itemId: id, game: 'hear-and-tap', mode: 1 }), c, seen, seeded(s), true);
        if (t.game !== 'hear-and-tap') throw new Error();
        for (const o of t.objects) if (o.cue.tint) expect(places.has(o.cue.image), `${id}: ${o.cue.image}`).toBe(false);
        if (id === 'park' || id === 'farm') expect(t.sentence).toBe(`Tap the ${id}.`);
      }
    }
  });

  describe('feed', () => {
    const words = c.levels.flatMap((l) => l.words);
    const byId = new Map(words.map((w) => [w.id, w]));
    const feedTask = (itemId: string, sd: number, seenSet: Set<string> = seen, mode: 0 | 1 | 2 = 1) => {
      const t = buildTask(slot({ itemId, game: 'feed', mode }), c, seenSet, seeded(sd), true);
      if (t.game !== 'feed') throw new Error(t.game);
      return t;
    };
    const isFood = (image: string) => words.find((w) => w.image === image)!.tags?.includes('food') === true;

    it('with seen colours: "I want the red apple!", one wrong item is the same food in another colour, two are other foods', () => {
      const adjs = new Set<string>();
      for (let sd = 0; sd < 40; sd++) {
        for (const id of ['apple', 'banana', 'cake']) {
          const t = feedTask(id, sd);
          const w = byId.get(id)!;
          const m = /^I want the (\w+) (\w+)!$/.exec(t.speak);
          expect(m, t.speak).not.toBeNull();
          expect(m![2]).toBe(w.en);
          const adj = words.find((x) => x.pos === 'adj' && x.en === m![1])!;
          adjs.add(adj.id);
          expect(seen.has(adj.id)).toBe(true);
          const adjHe = w.gender === 'f' ? (adj.heF ?? adj.he) : adj.he;
          expect(t.he).toBe(`אני רוצה את ${heDef(w.he)} ${heDef(adjHe)}!`);
          expect(t.yes).toBe(`Yum! The ${adj.en} ${w.en}!`);
          expect(t.answerText).toBe(`The ${adj.en} ${w.en}!`);
          expect(t.items).toHaveLength(4);
          const right = t.items.filter((o) => o.correct);
          expect(right).toHaveLength(1);
          expect(right[0].cue).toEqual({ image: w.image, tint: adj.image.replace('swatch:', '') });
          const wrong = t.items.filter((o) => !o.correct);
          const sameFood = wrong.filter((o) => o.cue.image === w.image);
          expect(sameFood, 'exactly one same food in another colour').toHaveLength(1);
          expect(sameFood[0].cue.tint).not.toBe(right[0].cue.tint);
          const otherFoods = wrong.filter((o) => o.cue.image !== w.image);
          expect(otherFoods).toHaveLength(2);
          expect(new Set(otherFoods.map((o) => o.cue.image)).size).toBe(2);
          for (const o of t.items) {
            expect(isFood(o.cue.image)).toBe(true);
            expect(o.cue.tint, 'every item tinted').toBeTruthy();
          }
        }
      }
      expect(adjs.size).toBeGreaterThan(1);
    });

    it('banana (feminine) uses the feminine adjective form; pink takes the doubled ו', () => {
      const t = feedTask('banana', 3, new Set(['banana', 'apple', 'cake', 'egg', 'red', 'blue']));
      expect(t.speak).toMatch(/^I want the (red|blue) banana!$/);
      for (let sd = 0; sd < 30; sd++) {
        const p = feedTask('banana', sd, new Set(['banana', 'apple', 'cake', 'pink', 'blue']));
        if (p.speak === 'I want the pink banana!') {
          expect(p.he).toBe('אני רוצה את הבננה הוורודה!');
          return;
        }
      }
      throw new Error('pink never picked');
    });

    it('fewer than two seen colours: plain "I want the apple!" with three other foods', () => {
      for (const seenSet of [new Set(['apple', 'banana', 'cake', 'egg']), new Set(['apple', 'banana', 'cake', 'egg', 'red'])]) {
        const t = feedTask('apple', 1, seenSet);
        expect(t.speak).toBe('I want the apple!');
        expect(t.yes).toBe('Yum! The apple!');
        expect(t.answerText).toBe('The apple!');
        expect(t.he).toBe('אני רוצה את התפוח!');
        expect(t.items).toHaveLength(4);
        for (const o of t.items) {
          expect(o.cue.tint).toBeUndefined();
          expect(isFood(o.cue.image)).toBe(true);
        }
        expect(new Set(t.items.map((o) => o.cue.image)).size).toBe(4);
      }
    });

    it('uncountable food is never tinted ("the red milk")', () => {
      for (let sd = 0; sd < 10; sd++) expect(feedTask('milk', sd).speak).toBe('I want the milk!');
    });

    it('fillers are seen foods first', () => {
      const few = new Set(['apple', 'banana', 'cake', 'egg', 'cat']);
      for (let sd = 0; sd < 20; sd++) {
        const t = feedTask('apple', sd, few);
        for (const o of t.items.filter((x) => !x.correct)) {
          const id = words.find((w) => w.image === o.cue.image)!.id;
          expect(few.has(id), `${id} should be a seen filler`).toBe(true);
        }
      }
    });
  });

  describe('memory', () => {
    const words = c.levels.flatMap((l) => l.words);
    const byId = new Map(words.map((w) => [w.id, w]));
    const memTask = (itemId: string, mode: 0 | 1 | 2, sd: number, seenSet: Set<string> = seen) => {
      const t = buildTask(slot({ itemId, game: 'memory', mode }), c, seenSet, seeded(sd), true);
      if (t.game !== 'memory') throw new Error(t.game);
      return t;
    };
    it('modes 0-1: 3 pairs (6 cards); mode 2: 4 pairs (8 cards); each pair = picture card + word card', () => {
      for (const [mode, pairs] of [[0, 3], [1, 3], [2, 4]] as const) {
        for (let sd = 0; sd < 10; sd++) {
          for (const id of ['dog', 'red', 'run', 'monday', 'park']) {
            const t = memTask(id, mode, sd);
            expect(t.cards).toHaveLength(pairs * 2);
            const ids = new Set(t.cards.map((k) => k.wordId));
            expect(ids.size).toBe(pairs);
            expect(ids.has(id)).toBe(true);
            for (const wid of ids) {
              const two = t.cards.filter((k) => k.wordId === wid);
              expect(two.map((k) => k.face).sort()).toEqual(['picture', 'word']);
              const w = byId.get(wid)!;
              for (const k of two) {
                expect(k.en).toBe(w.en);
                expect(k.cue.image).toBe(w.image);
              }
              expect(w.level).toBeLessThanOrEqual(byId.get(id)!.level);
            }
            // pictures and words are all different
            const pics = t.cards.filter((k) => k.face === 'picture').map((k) => k.cue.image);
            expect(new Set(pics).size).toBe(pairs);
            const ens = t.cards.filter((k) => k.face === 'word').map((k) => k.en.toLowerCase());
            expect(new Set(ens).size).toBe(pairs);
            expect(t.speak).toBe(byId.get(id)!.en);
            expect(t.he).toBe(wordGloss(byId.get(id)!));
          }
        }
      }
    });
    it('uses only seen words besides the target, same level first', () => {
      const few = new Set(['dog', 'cat', 'bird', 'red', 'blue']);
      for (let sd = 0; sd < 20; sd++) {
        const t = memTask('dog', 2, sd, few);
        for (const k of t.cards) expect(few.has(k.wordId), k.wordId).toBe(true);
        const t0 = memTask('dog', 0, sd, few);
        expect(new Set(t0.cards.map((k) => k.wordId))).toEqual(new Set(['dog', 'cat', 'bird']));
      }
    });
    it('cards are shuffled (the pair is not always side by side)', () => {
      const firsts = new Set<string>();
      for (let sd = 0; sd < 20; sd++) firsts.add(memTask('dog', 0, sd).cards.map((k) => `${k.wordId}:${k.face}`).join(','));
      expect(firsts.size).toBeGreaterThan(5);
    });
  });

  describe('type-word', () => {
    it('the spelling item\'s word; picture shown in modes 0-1 only; Hebrew gloss for the hint', () => {
      for (const [mode, show] of [[0, true], [1, true], [2, false]] as const) {
        for (const id of ['cat', 'run', 'monday']) {
          const t = buildTask(slot({ itemId: `spell:${id}`, kind: 'spelling', game: 'type-word', mode }), c, seen, seeded(1), true);
          if (t.game !== 'type-word') throw new Error(t.game);
          const w = c.levels.flatMap((l) => l.words).find((x) => x.id === id)!;
          expect(t.itemId).toBe(`spell:${id}`);
          expect(t.word.id).toBe(id);
          expect(t.cue).toEqual({ image: w.image });
          expect(t.showPicture).toBe(show);
          expect(t.he).toBe(wordGloss(w));
        }
      }
    });
  });

  describe('batch B', () => {
    const words = c.levels.flatMap((l) => l.words);
    const byId = new Map(words.map((w) => [w.id, w]));
    const patterns = c.levels.flatMap((l) => l.patterns);
    const pslot = (itemId: string, game: Slot['game'], mode: 0 | 1 | 2 = 1): Slot => slot({ itemId, kind: 'pattern', game, mode });
    const build = (sl: Slot, sd: number, seenSet: Set<string> = seen) => buildTask(sl, c, seenSet, seeded(sd), true);

    describe('parrot', () => {
      const parrot = (id: string, mode: 0 | 1 | 2, sd: number, seenSet: Set<string> = seen) => {
        const t = build(slot({ itemId: id, game: 'parrot', mode }), sd, seenSet);
        if (t.game !== 'parrot') throw new Error(t.game);
        return t;
      };
      it('sequence of 2 / 3 / 4 words by mode including the target; 6 distinct pictures holding every sequence word', () => {
        for (const [mode, n] of [[0, 2], [1, 3], [2, 4]] as const) {
          for (let sd = 0; sd < 15; sd++) {
            for (const id of ['cat', 'red', 'apple', 'run', 'monday', 'park']) {
              const t = parrot(id, mode, sd);
              expect(t.sequence).toHaveLength(n);
              expect(t.sequence.map((x) => x.id)).toContain(id);
              expect(new Set(t.sequence.map((x) => x.id)).size).toBe(n);
              for (const x of t.sequence) expect(x.en).toBe(byId.get(x.id)!.en);
              expect(t.pictures).toHaveLength(6);
              expect(new Set(t.pictures.map((p) => p.cue.image)).size).toBe(6);
              expect(new Set(t.pictures.map((p) => p.id)).size).toBe(6);
              for (const x of t.sequence) expect(t.pictures.find((p) => p.id === x.id)!.cue.image).toBe(byId.get(x.id)!.image);
              expect(t.word.id).toBe(id);
              expect(t.he).toBe(t.sequence.map((x) => wordGloss(byId.get(x.id)!)).join(', '));
            }
          }
        }
      });
      it('spoken words are the target plus SEEN words of its level or its mixed levels', () => {
        const few = new Set(['cat', 'dog', 'bird', 'red', 'blue', 'apple']);
        const lvl1Mix = new Set([1, ...(c.levels[0].mixWith ?? [])]);
        for (let sd = 0; sd < 30; sd++) {
          const t = parrot('cat', 2, sd, few);
          for (const x of t.sequence) {
            expect(few.has(x.id), x.id).toBe(true);
            expect(lvl1Mix.has(byId.get(x.id)!.level), x.id).toBe(true);
          }
        }
      });
      it('the target is not always first', () => {
        const at = new Set<number>();
        for (let sd = 0; sd < 30; sd++) at.add(parrot('cat', 1, sd).sequence.findIndex((x) => x.id === 'cat'));
        expect(at.size).toBeGreaterThan(1);
      });
      it('with too few seen words the sequence shrinks instead of using unseen words', () => {
        const t = parrot('cat', 2, 1, new Set(['cat', 'dog']));
        expect(t.sequence.map((x) => x.id).sort()).toEqual(['cat', 'dog']);
        expect(t.pictures).toHaveLength(6);
      });
    });

    describe('potion', () => {
      const potion = (id: string, mode: 0 | 1 | 2, sd: number, seenSet: Set<string> = seen) => {
        const t = build(pslot(id, 'potion', mode), sd, seenSet);
        if (t.game !== 'potion') throw new Error(t.game);
        return t;
      };
      const multi = ['p2-the-noun-is-color', 'p4-he-she-likes', 'p5-can', 'p6-is-ing', 'p7-yesterday', 'p8-on-day-i', 'p9-adj-subj-ing-place', 'p9-yesterday-place'];
      it('one shelf per template slot in template order, 3 bottles each, exactly one correct = the sentence word', () => {
        for (const id of multi) {
          for (let sd = 0; sd < 10; sd++) {
            const t = potion(id, 1, sd);
            const tpl = patterns.find((p) => p.id === id)!.templates[t.sentence.templateIndex];
            const order = tpl.en.flatMap((tok) => {
              const m = /^\{(\w+)(\+\w+)?\}$/.exec(tok);
              return m ? [m[1]] : [];
            });
            expect(t.shelves.map((sh) => sh.slot)).toEqual(order);
            for (const sh of t.shelves) {
              expect(sh.bottles).toHaveLength(3);
              const right = sh.bottles.filter((b) => b.correct);
              expect(right).toHaveLength(1);
              const wid = t.sentence.wordIds[t.sentence.slots.indexOf(sh.slot)];
              expect(right[0].wordId).toBe(wid);
              expect(right[0].cue.image).toBe(byId.get(wid)!.image);
              expect(new Set(sh.bottles.map((b) => b.cue.image)).size).toBe(3);
              for (const b of sh.bottles) {
                const w = byId.get(b.wordId)!;
                const spec = tpl.slots[sh.slot];
                expect(w.pos, `${id} ${sh.slot} ${w.id}`).toBe(spec.pos);
                if (spec.tag) expect(w.tags ?? []).toContain(spec.tag);
                if (spec.excludeTag) expect(w.tags ?? []).not.toContain(spec.excludeTag);
                if (spec.requires === 'enEd') expect(w.enEd).toBeTruthy();
                expect(spec.excludeIds ?? []).not.toContain(w.id);
              }
            }
            expect(t.speak).toBe(t.sentence.text);
            expect(t.he).toBe(t.sentence.he);
          }
        }
      });
      it('parts rebuild the sentence: labels for literal tokens, a shelf per slot', () => {
        for (const id of multi) {
          const t = potion(id, 0, 3);
          const shelves = t.parts.filter((p): p is { shelf: number } => 'shelf' in p).map((p) => p.shelf);
          expect(shelves).toEqual(t.shelves.map((_, i) => i));
          const tokens = t.parts.map((p) => ('label' in p ? p.label : '#'));
          expect(tokens.length).toBe(t.sentence.en.length);
          t.sentence.en.forEach((w, i) => {
            if (tokens[i] !== '#') expect(tokens[i]).toBe(w);
          });
        }
        const p9 = potion('p9-yesterday-place', 1, 2);
        expect(p9.parts.map((p) => ('label' in p ? p.label : '#')).slice(0, 2)).toEqual(['Yesterday', 'the']);
      });
      it('p4 plural shelf: the right bottle shows the sentence\'s count (3 for "likes cats"); singular-only nouns stay single', () => {
        for (let sd = 0; sd < 20; sd++) {
          const t = potion('p4-he-she-likes', 1, sd);
          const sh = t.shelves.find((x) => x.slot === 'NOUN')!;
          const right = sh.bottles.find((b) => b.correct)!;
          expect(right.cue.count).toBe(t.sentence.cue.count);
          for (const b of sh.bottles) {
            const w = byId.get(b.wordId)!;
            const single = w.countable === false || w.likesSingular === true;
            expect(b.cue.count, w.id).toBe(single ? undefined : 3);
          }
          for (const b of t.shelves.find((x) => x.slot === 'SUBJ')!.bottles) expect(b.cue.count).toBeUndefined();
        }
      });
      it('text shown in mode 0 only', () => {
        expect(potion('p6-is-ing', 0, 1).showText).toBe(true);
        expect(potion('p6-is-ing', 1, 1).showText).toBe(false);
        expect(potion('p6-is-ing', 2, 1).showText).toBe(false);
      });
    });

    describe('detective', () => {
      const detective = (id: string, mode: 0 | 1 | 2, sd: number, seenSet: Set<string> = seen) => {
        const t = build(pslot(id, 'detective', mode), sd, seenSet);
        if (t.game !== 'detective') throw new Error(t.game);
        return t;
      };
      const key = (cue: { image: string; tint?: string; badges?: string[] }) => `${cue.image}|${cue.tint ?? ''}|${(cue.badges ?? []).join(',')}`;
      it('6 composed suspects, exactly one correct, all different; subject picture + verb badge (+ place badge)', () => {
        for (const id of ['p5-can', 'p6-is-ing', 'p7-yesterday', 'p9-adj-subj-ing-place', 'p9-yesterday-place']) {
          for (let sd = 0; sd < 15; sd++) {
            const t = detective(id, 1, sd);
            expect(t.suspects).toHaveLength(6);
            expect(t.suspects.filter((x) => x.correct)).toHaveLength(1);
            expect(new Set(t.suspects.map((x) => key(x.cue))).size).toBe(6);
            const s = t.sentence;
            const at = (slotName: string) => s.wordIds[s.slots.indexOf(slotName)];
            const right = t.suspects.find((x) => x.correct)!.cue;
            expect(right.image).toBe(byId.get(at('SUBJ'))!.image);
            const hasPlace = s.slots.includes('PLACE');
            expect(right.badges).toEqual(hasPlace ? [byId.get(at('VERB'))!.image, byId.get(at('PLACE'))!.image] : [byId.get(at('VERB'))!.image]);
            if (s.slots.includes('ADJ')) expect(right.tint).toBe(byId.get(at('ADJ'))!.image.replace('swatch:', ''));
            else expect(right.tint).toBeUndefined();
            for (const x of t.suspects) expect(x.cue.badges).toHaveLength(hasPlace ? 2 : 1);
            expect(t.speak).toBe(s.text);
            expect(t.he).toBe(s.he);
          }
        }
      });
      it('never a white (untintable) subject in p9a', () => {
        for (let sd = 0; sd < 30; sd++) for (const x of detective('p9-adj-subj-ing-place', 1, sd).suspects) expect(x.cue.tint).not.toBe('#f8f8f8');
      });
      it('no wrong tile differs from the right one only by a confusable verb (laugh / smile, talk / sing)', () => {
        const verbOf = (img: string) => words.find((w) => w.pos === 'verb' && w.image === img)!.id;
        let sawConfusable = false;
        for (let sd = 0; sd < 60; sd++) {
          for (const id of ['p6-is-ing', 'p7-yesterday', 'p9-yesterday-place']) {
            const t = detective(id, 1, sd);
            const right = t.suspects.find((x) => x.correct)!.cue;
            const rv = verbOf(right.badges![0]);
            if (['laugh', 'smile', 'talk', 'sing'].includes(rv)) sawConfusable = true;
            const canon = (cue: typeof right) => {
              const v = verbOf(cue.badges![0]);
              const group = CONFUSABLE.find((g) => g.includes(v));
              return `${cue.image}|${cue.tint ?? ''}|${group ? group[0] : v}|${cue.badges![1] ?? ''}`;
            };
            const keys = t.suspects.map((x) => canon(x.cue));
            expect(new Set(keys).size, keys.join(' ')).toBe(6);
          }
        }
        expect(sawConfusable).toBe(true);
        expect(samePicture('laugh', 'smile')).toBe(true);
        expect(samePicture('smile', 'laugh')).toBe(true);
        expect(samePicture('talk', 'sing')).toBe(true);
        expect(samePicture('walk', 'walk')).toBe(true);
        expect(samePicture('laugh', 'talk')).toBe(false);
      });
      it('text shown in mode 0 only', () => {
        expect(detective('p6-is-ing', 0, 1).showText).toBe(true);
        expect(detective('p6-is-ing', 2, 1).showText).toBe(false);
      });
    });

    describe('stones', () => {
      const stones = (id: string, sd: number, seenSet: Set<string> = seen) => {
        const t = build(pslot(id, 'stones', 1), sd, seenSet);
        if (t.game !== 'stones') throw new Error(t.game);
        return t;
      };
      it('three sentences: same template and subject, three different pictures (verbs differ in p7); pictures and tiles match', () => {
        for (const id of ['p7-yesterday', 'p9-yesterday-place']) {
          for (let sd = 0; sd < 20; sd++) {
            const t = stones(id, sd);
            expect(t.story).toHaveLength(3);
            const subj = (s: (typeof t.story)[0]) => s.wordIds[s.slots.indexOf('SUBJ')];
            const verb = (s: (typeof t.story)[0]) => s.wordIds[s.slots.indexOf('VERB')];
            expect(new Set(t.story.map(subj)).size).toBe(1);
            expect(new Set(t.story.map((s) => s.templateIndex)).size).toBe(1);
            if (id === 'p7-yesterday') expect(new Set(t.story.map(verb)).size).toBe(3);
            expect(new Set(t.pictures.map((p) => JSON.stringify(p))).size).toBe(3);
            expect(new Set(t.tiles).size).toBe(3);
            t.story.forEach((s, i) => {
              const place = s.slots.includes('PLACE') ? byId.get(s.wordIds[s.slots.indexOf('PLACE')])!.image : undefined;
              expect(t.pictures[i]).toEqual(place ? { image: byId.get(verb(s))!.image, badges: [place] } : { image: byId.get(verb(s))!.image });
            });
            expect([...t.tiles].sort()).toEqual(t.story.map((s) => s.text).sort());
            expect(t.tiles).not.toEqual(t.story.map((s) => s.text));
            const w = byId.get(subj(t.story[0]))!;
            expect(t.speak).toBe(`What did the ${w.en} do yesterday?`);
            expect(t.he).toBe(`מה ${w.gender === 'f' ? 'עשתה' : 'עשה'} ${heDef(w.he)} אתמול?`);
          }
        }
      });
      it('never two confusable verbs (laugh + smile, talk + sing) in one story', () => {
        for (let sd = 0; sd < 60; sd++) {
          for (const id of ['p7-yesterday', 'p9-yesterday-place']) {
            const vs = stones(id, sd).story.map((s) => s.wordIds[s.slots.indexOf('VERB')]);
            for (const a of vs) for (const b of vs) if (a !== b) expect(samePicture(a, b), vs.join(',')).toBe(false);
          }
        }
        // only laugh / smile / walk seen for mom: laugh and smile cannot both be in the story
        const few = new Set(['mom', 'laugh', 'smile', 'walk', 'talk']);
        for (let sd = 0; sd < 20; sd++) {
          const vs = stones('p7-yesterday', sd, few).story.map((s) => s.wordIds[1]);
          expect(vs.includes('laugh') && vs.includes('smile'), vs.join(',')).toBe(false);
        }
      });
      it('never uses unseen words: another subject is chosen; with no story at all it throws NoStoryError', () => {
        const few = new Set(['dog', 'walk', 'wave', 'mom', 'talk', 'cook', 'paint']);
        for (let sd = 0; sd < 20; sd++) {
          const t = stones('p7-yesterday', sd, few);
          for (const s of t.story) for (const wid of s.wordIds) expect(few.has(wid), wid).toBe(true);
          expect(t.story[0].wordIds[0]).toBe('mom');
        }
        expect(() => stones('p7-yesterday', 1, new Set(['dog', 'walk', 'wave']))).toThrow(NoStoryError);
        expect(() => stones('p7-yesterday', 1, new Set(['mom', 'laugh', 'smile', 'walk']))).toThrow(NoStoryError);
      });
      it('the story uses seen words when possible', () => {
        const few = new Set(['mom', 'walk', 'talk', 'cook', 'paint', 'dog']);
        for (let sd = 0; sd < 20; sd++) for (const s of stones('p7-yesterday', sd, few).story) for (const wid of s.wordIds) expect(few.has(wid), wid).toBe(true);
      });
    });

    describe('planner', () => {
      const planner = (id: string, mode: 0 | 1 | 2, sd: number, seenSet: Set<string> = seen) => {
        const t = build(slot({ itemId: id, game: 'planner', mode }), sd, seenSet);
        if (t.game !== 'planner') throw new Error(t.game);
        return t;
      };
      const days = words.filter((w) => w.tags?.includes('day'));
      it('"On Tuesday I swim.": the target day, a p8 verb; all 7 day cards Sunday first, exactly one correct', () => {
        const p8 = patterns.find((p) => p.id === 'p8-on-day-i')!;
        for (const d of days) {
          for (let sd = 0; sd < 10; sd++) {
            const t = planner(d.id, (sd % 3) as 0 | 1 | 2, sd);
            expect(t.word.id).toBe(d.id);
            expect(t.sentence.patternId).toBe('p8-on-day-i');
            expect(t.sentence.wordIds).toContain(d.id);
            const verbId = t.sentence.wordIds[t.sentence.slots.indexOf('VERB')];
            expect(p8.templates[0].slots.VERB.excludeIds ?? []).not.toContain(verbId);
            expect(t.cue).toEqual({ image: byId.get(verbId)!.image });
            expect(t.days.map((x) => x.cue.image)).toEqual(['cal:1', 'cal:2', 'cal:3', 'cal:4', 'cal:5', 'cal:6', 'cal:7']);
            expect(t.days.filter((x) => x.correct).map((x) => x.wordId)).toEqual([d.id]);
            expect(t.speak).toBe(t.sentence.text);
            expect(t.speak).toMatch(new RegExp(`^On ${d.en} I \\w+\\.$`));
            expect(t.he).toBe(t.sentence.he);
            expect(t.showText).toBe(sd % 3 === 0);
          }
        }
      });
      it('the verb is a seen one when any is seen', () => {
        for (let sd = 0; sd < 20; sd++) {
          const t = planner('tuesday', 1, sd, new Set(['tuesday', 'swim', 'read']));
          expect(['On Tuesday I swim.', 'On Tuesday I read.']).toContain(t.speak);
        }
      });
    });
  });

  it('hear-and-tap Hebrew uses heDef: "הקישי על הוורוד"', () => {
    const t = buildTask(slot({ itemId: 'pink', game: 'hear-and-tap' }), c, seen, seeded(1), true);
    if (t.game !== 'hear-and-tap') throw new Error();
    expect(t.he).toBe('הקישי על הוורוד');
    const r = buildTask(slot({ itemId: 'red', game: 'hear-and-tap' }), c, seen, seeded(1), true);
    if (r.game !== 'hear-and-tap') throw new Error();
    expect(r.he).toBe('הקישי על האדום');
  });
});

