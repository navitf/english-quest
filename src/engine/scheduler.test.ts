import { describe, it, expect } from 'vitest';
import rawContent from '../content/content.json';
import type { Content } from '../content/schema';
import { composeRound, gamesFor, materializeItems, MIN_ROUND, ROUND_SIZE, type ProgressView, type Slot } from './scheduler';
import { newItem } from './srs';
import { seeded } from './rng';
import { spellingId, type ItemState } from './types';

const content = rawContent as Content;
const now = 1_000_000_000;
const FAR = now + 1e9;
const L1 = content.levels[0];
const L2 = content.levels[1];
const words1 = L1.words.map((w) => w.id);
const words2 = L2.words.map((w) => w.id);

const seen = (id: string, o: Partial<ItemState> = {}): ItemState => ({
  ...newItem(id, id.startsWith('spell:') ? 'spelling' : id.startsWith('p') && id.includes('-') ? 'pattern' : 'word'),
  seen: true,
  due: FAR,
  strength: 0.5,
  ...o,
});
const progress = (items: ItemState[], currentLevel = 1, round = 0): ProgressView => ({
  items: Object.fromEntries(items.map((s) => [s.id, s])),
  currentLevel,
  round,
});
const ids = (slots: Slot[]) => new Set(slots.map((s) => s.itemId));

function expectNoTriples(slots: Slot[]) {
  for (let i = 2; i < slots.length; i++) {
    const same = slots[i].itemId === slots[i - 1].itemId && slots[i].itemId === slots[i - 2].itemId;
    expect(same, `triple at ${i}: ${slots.map((s) => s.itemId).join(',')}`).toBe(false);
  }
}
const family = (id: string) => id.replace(/^spell:/, '');
const taskCount = (slots: Slot[]) => {
  const per = new Map<string, number>();
  for (const s of slots) if (!s.introduce) per.set(s.itemId, (per.get(s.itemId) ?? 0) + 1);
  return per;
};
/**
 * <= 3 hangman task slots; one task slot per item (two only when the round would otherwise be
 * shorter than 6); a word and its spelling never share a round; no two adjacent hangman slots
 * when other slots exist.
 */
function expectCaps(slots: Slot[]) {
  const hangmen = slots.filter((s) => !s.introduce && s.game === 'balloon-hangman').length;
  expect(hangmen, `hangman x${hangmen}`).toBeLessThanOrEqual(3);
  const per = taskCount(slots);
  const doubled = [...per.values()].some((n) => n > 1);
  for (const [id, n] of per) expect(n, `${id} x${n}`).toBeLessThanOrEqual(2);
  if (doubled) expect(slots.length, 'doubling only in rounds that would be < 6').toBeLessThanOrEqual(MIN_ROUND + 1);
  const fams = slots.map((s) => family(s.itemId));
  expect(new Set(fams).size, `word and its spelling in one round: ${fams.join(',')}`).toBe(ids(slots).size);
  const hang = (s: Slot) => !s.introduce && s.game === 'balloon-hangman';
  if (slots.some((s) => !hang(s))) {
    for (let i = 1; i < slots.length; i++) expect(hang(slots[i]) && hang(slots[i - 1]), `adjacent hangman at ${i}`).toBe(false);
  }
}
function expectIntroducedBeforeTasked(slots: Slot[]) {
  for (const id of ids(slots)) {
    const intro = slots.findIndex((s) => s.itemId === id && s.introduce);
    if (intro < 0) continue;
    const firstNormal = slots.findIndex((s) => s.itemId === id && !s.introduce);
    expect(firstNormal, `normal slot for ${id}`).toBeGreaterThanOrEqual(intro + 2);
  }
}

// Mixed fixture: level 2 current; level-1 items due at various strengths, a solid one,
// level-2 items partly seen, one spelling-ready word.
const mixed = progress(
  [
    seen('cat', { strength: 0.3, due: now - 1 }),
    seen('dog', { strength: 0.75, due: now - 1 }),
    seen('bird', { strength: 0.9 }),
    seen('fish', { strength: 0.65 }),
    seen('red', { strength: 0.2, due: now - 5 }),
    seen('blue', { strength: 0.5 }),
    seen('green', { strength: 0.62, due: now - 2 }),
    seen('p1-it-is-a', { strength: 0.45, due: now - 3 }),
  ],
  2,
  4,
);

describe('composeRound', () => {
  it('first round on fresh progress: 4 new words, each introduced once and tasked once (8 slots)', () => {
    const slots = composeRound(progress([]), content, now, seeded(1), true);
    expect(slots).toHaveLength(8);
    expect(ids(slots).size).toBe(4);
    for (const id of ids(slots)) {
      expect(slots.filter((s) => s.itemId === id && s.introduce)).toHaveLength(1);
      expect(slots.filter((s) => s.itemId === id && !s.introduce)).toHaveLength(1);
    }
    expectIntroducedBeforeTasked(slots);
    expectCaps(slots);
  });

  it('a rich pool never shows the same item twice in a round', () => {
    const p = progress(
      [...words1, ...words2, 'p1-it-is-a', 'p2-the-noun-is-color'].map((id) => seen(id, { strength: 0.5, due: now - 1 })),
      2,
    );
    for (let seed = 0; seed < 30; seed++) {
      const slots = composeRound(p, content, now, seeded(seed), true);
      expect(slots).toHaveLength(ROUND_SIZE);
      expect(ids(slots).size).toBe(ROUND_SIZE);
      expect(slots.some((s) => s.introduce)).toBe(false);
    }
  });

  it('a word and its spelling never share a round even when both are due in the same batch', () => {
    const p = progress([
      ...words1.map((id) => seen(id, { strength: 0.3, due: now - 1 })),
      ...words1.map((id) => seen(spellingId(id), { strength: 0.3, due: now - 1 })),
    ]);
    for (let seed = 0; seed < 30; seed++) expectCaps(composeRound(p, content, now, seeded(seed), true));
  });

  it('a word and its spelling never share a round', () => {
    const p = progress([
      ...words1.map((id) => seen(id, { strength: 0.65, due: now - 1 })),
      ...words1.map((id) => seen(spellingId(id), { strength: 0.3, due: now - 1 })),
    ]);
    for (let seed = 0; seed < 30; seed++) {
      const slots = composeRound(p, content, now, seeded(seed), true);
      expectCaps(slots);
      expect(slots.some((s) => s.kind === 'spelling')).toBe(true);
    }
  });

  it('never three consecutive slots on the same item', () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const p of [progress([]), mixed]) {
        const slots = composeRound(p, content, now, seeded(seed), seed % 2 === 0);
        expect(slots.length).toBeGreaterThanOrEqual(MIN_ROUND);
        expect(slots.length).toBeLessThanOrEqual(ROUND_SIZE);
        expectNoTriples(slots);
        expectCaps(slots);
        expectIntroducedBeforeTasked(slots);
      }
    }
  });

  it('no new items when 3 weak items exist in the current level', () => {
    const p = progress(words1.slice(0, 3).map((id) => seen(id, { strength: 0.3 })));
    const slots = composeRound(p, content, now, seeded(7), true);
    expect(slots).toHaveLength(MIN_ROUND); // 3-item pool: each item twice so the round reaches 6
    expect(slots.some((s) => s.introduce)).toBe(false);
    expect(ids(slots)).toEqual(new Set(words1.slice(0, 3)));
    // with only 2 weak, new items are allowed again
    const p2 = progress(words1.slice(0, 2).map((id) => seen(id, { strength: 0.3 })));
    expect(composeRound(p2, content, now, seeded(7), true).some((s) => s.introduce)).toBe(true);
  });

  it('due items come first and weakest first', () => {
    const strengths = [0.5, 0.1, 0.3, 0.6, 0.2, 0.45];
    const p = progress(
      strengths.map((strength, i) => seen(words1[i], { strength, due: now - 1 })),
      2,
    );
    const slots = composeRound(p, content, now, seeded(3), true);
    const chosenL1 = [...ids(slots)].filter((id) => words1.includes(id));
    // the 4 weakest due words are the review picks; the others may join as pool-widening extras
    expect(chosenL1).toEqual(expect.arrayContaining([words1[1], words1[4], words1[2], words1[5]]));
    expect(slots[0].itemId).toBe(words1[1]);
    expect(slots[0].introduce).toBe(false);
    // the remaining picks are level-2 new items
    expect([...ids(slots)].filter((id) => !words1.includes(id)).every((id) => words2.includes(id))).toBe(true);
  });

  it('hint-deferred item (notBeforeRound > round) is excluded', () => {
    const p = progress(
      [seen('cat', { strength: 0.05, due: now - 1, notBeforeRound: 5 }), seen('dog', { strength: 0.3, due: now - 1 })],
      1,
      4,
    );
    const slots = composeRound(p, content, now, seeded(2), true);
    expect(ids(slots).has('cat')).toBe(false);
    expect(ids(slots).has('dog')).toBe(true);
    // next round it is back
    const later = composeRound({ ...p, round: 5 }, content, now, seeded(2), true);
    expect(ids(later).has('cat')).toBe(true);
  });

  it('spelling slot appears only for words with strength >= 0.6', () => {
    const items = [
      ...words1.map((id) => seen(id, { strength: 0.5 })),
      seen('p1-it-is-a', { strength: 0.8 }),
    ];
    items[0] = seen('cat', { strength: 0.65 });
    items[1] = seen('dog', { strength: 0.55 });
    const p = progress(items);
    const mat = materializeItems(p, content);
    expect(mat[spellingId('cat')]).toEqual(newItem(spellingId('cat'), 'spelling'));
    expect(mat[spellingId('dog')]).toBeUndefined();
    expect(p.items[spellingId('cat')]).toBeUndefined(); // no mutation
    for (let seed = 0; seed < 20; seed++) {
      const slots = composeRound(p, content, now, seeded(seed), true);
      const spelling = slots.filter((s) => s.kind === 'spelling');
      expect(spelling.length).toBeGreaterThan(0);
      for (const s of spelling) {
        expect(s.itemId).toBe(spellingId('cat'));
        if (!s.introduce) expect(['balloon-hangman', 'unscramble', 'type-word']).toContain(s.game);
      }
      expect(slots.some((s) => s.game === 'balloon-hangman' && s.itemId !== spellingId('cat'))).toBe(false);
    }
  });

  it('hear-and-tap never scheduled when audio unavailable', () => {
    let sawHear = false;
    for (let seed = 0; seed < 50; seed++) {
      for (const p of [progress([]), mixed]) {
        expect(composeRound(p, content, now, seeded(seed), false).some((s) => s.game === 'hear-and-tap')).toBe(false);
        sawHear ||= composeRound(p, content, now, seeded(seed), true).some((s) => s.game === 'hear-and-tap');
      }
    }
    expect(sawHear).toBe(true);
  });

  it('is deterministic per seed and does not mutate progress', () => {
    const before = JSON.stringify(mixed);
    const a = composeRound(mixed, content, now, seeded(11), true);
    const b = composeRound(mixed, content, now, seeded(11), true);
    expect(a).toEqual(b);
    expect(JSON.stringify(mixed)).toBe(before);
  });

  it('assigns games by kind', () => {
    const slots = composeRound(mixed, content, now, seeded(5), true);
    for (const s of slots) {
      if (s.kind === 'pattern') expect(['build-sentence', 'sentence-pick', 'potion', 'detective', 'stones']).toContain(s.game);
      if (s.kind === 'pattern' && s.introduce) expect(s.game).toBe('build-sentence');
      if (s.kind === 'spelling' && !s.introduce) expect(['balloon-hangman', 'unscramble', 'type-word']).toContain(s.game);
      if (s.kind === 'word') expect(['picture-match', 'word-match', 'hear-and-tap', 'feed', 'memory', 'parrot', 'planner']).toContain(s.game);
    }
  });

  it('pattern items get build-sentence, sentence-pick and potion with audio, only build-sentence without', () => {
    const games = (audio: boolean) => {
      const out = new Set<string>();
      for (let seed = 0; seed < 60; seed++)
        for (const s of composeRound(withP2, content, now, seeded(seed), audio)) if (s.kind === 'pattern' && !s.introduce) out.add(`${s.itemId}:${s.game}`);
      return out;
    };
    const withP2 = progress([...Object.values(mixed.items), seen('p2-the-noun-is-color', { strength: 0.3, due: now - 4 })], 2, 4);
    expect([...games(true)].filter((g) => g.startsWith('p2')).sort()).toEqual(['p2-the-noun-is-color:build-sentence', 'p2-the-noun-is-color:potion', 'p2-the-noun-is-color:sentence-pick']);
    expect([...games(false)].filter((g) => g.startsWith('p2'))).toEqual(['p2-the-noun-is-color:build-sentence']);
  });

  it('one-slot patterns (p1, p3) never get sentence-pick: the picture would give the answer away', () => {
    const p = progress(
      ['p1-it-is-a', 'p2-the-noun-is-color', 'p3-i-have-i-like', 'cat', 'dog', 'red', 'apple'].map((id) => seen(id, { strength: 0.3, due: now - 1 })),
      3,
      4,
    );
    for (let seed = 0; seed < 60; seed++)
      for (const s of composeRound(p, content, now, seeded(seed), true))
        if (s.itemId === 'p1-it-is-a' || s.itemId === 'p3-i-have-i-like') expect(s.game, s.itemId).toBe('build-sentence');
  });

  it('drops the solid fun slot first when every cap is full (4 + 3 + 2 new x2 + 1 > 10)', () => {
    const p = progress(
      [
        ...words1.slice(0, 4).map((id) => seen(id, { strength: 0.5, due: now - 1 })),
        seen('bird', { strength: 0.5, due: now - 1 }),
        ...words2.slice(0, 3).map((id) => seen(id, { strength: 0.5 })),
        seen('rabbit', { strength: 0.9 }),
      ],
      2,
    );
    const slots = composeRound(p, content, now, seeded(9), true);
    expect(slots).toHaveLength(ROUND_SIZE);
    expect(slots.filter((s) => s.introduce)).toHaveLength(2);
    expect(ids(slots).has('rabbit')).toBe(false);
    expectNoTriples(slots);
    expectIntroducedBeforeTasked(slots);
  });

  it('a lone eligible item gets only the slots the no-triple rule allows', () => {
    const levelIds = [...words1, 'p1-it-is-a'];
    const p = progress(
      levelIds.map((id, i) => seen(id, { strength: 0.5, notBeforeRound: i === 0 ? 0 : 9 })),
      1,
      3,
    );
    const slots = composeRound(p, content, now, seeded(1), true);
    expect(slots.map((s) => s.itemId)).toEqual([words1[0], words1[0]]);
  });

  it('topic focus: only the focused topic and its natural mixes take part (colors with animals)', () => {
    const everything = [
      ...words1.map((id) => seen(id, { strength: 0.2, due: now - 1 })),
      ...words2.map((id) => seen(id, { strength: 0.2, due: now - 1 })),
      ...content.levels[2].words.map((w) => seen(w.id, { strength: 0.2, due: now - 1 })),
      ...content.levels[3].words.map((w) => seen(w.id, { strength: 0.2, due: now - 1 })),
    ];
    // focus Colors (2): animals (1) and food (3) may join, people (4) may not
    const colors = composeRound(progress(everything, 2), content, now, seeded(2), true);
    const lv = (id: string) => content.levels.find((l) => l.words.some((w) => w.id === id))!.level;
    for (const id of ids(colors)) expect([1, 2, 3], id).toContain(lv(id));
    expect([...ids(colors)].some((id) => lv(id) === 1 || lv(id) === 3)).toBe(true);
    // focus People (4): nothing from other topics, even when due
    const people = composeRound(progress(everything, 4), content, now, seeded(2), true);
    for (const id of ids(people)) expect(lv(id), id).toBe(4);
    // focus Animals (1): colors may join, food may not
    const animals = composeRound(progress(everything, 1), content, now, seeded(2), true);
    for (const id of ids(animals)) expect([1, 2], id).toContain(lv(id));
  });

  it('topic focus: picking a later topic introduces its words right away', () => {
    const slots = composeRound(progress([], 3), content, now, seeded(2), true);
    const intro = slots.filter((s) => s.introduce).map((s) => s.itemId);
    expect(intro.length).toBeGreaterThan(0);
    expect(intro.every((id) => content.levels[2].words.some((w) => w.id === id))).toBe(true);
  });

  it('returns [] when nothing is schedulable', () => {
    const p = progress([...words1, 'p1-it-is-a'].map((id) => seen(id, { notBeforeRound: 9 })), 1, 3);
    expect(composeRound(p, content, now, seeded(1), true)).toEqual([]);
  });

  it('introduces unseen spelling for lower-level words after the current level is seen', () => {
    // L2 items seen (not weak, not spelling-ready) so the new pool reaches spelling, which ranks after them.
    const p = progress(
      [
        ...[...words1, 'p1-it-is-a'].map((id) => seen(id, { strength: 0.8 })),
        ...[...words2, 'p2-the-noun-is-color'].map((id) => seen(id, { strength: 0.5 })),
      ],
      2,
    );
    const slots = composeRound(p, content, now, seeded(4), true);
    const intro = slots.filter((s) => s.introduce);
    expect(intro.length).toBeGreaterThan(0);
    for (const s of intro) {
      expect(s.kind).toBe('spelling');
      expect(words1.map(spellingId)).toContain(s.itemId);
    }
  });

  it('backfills a thin pool to at least 5 distinct items', () => {
    const levelIds = [...words1, 'p1-it-is-a'];
    const p = progress([
      ...levelIds.map((id) => seen(id, { strength: 0.9 })),
      ...words1.map((id) => seen(spellingId(id), { strength: 0.9 })),
    ]);
    const slots = composeRound(p, content, now, seeded(6), true);
    expect(slots).toHaveLength(ROUND_SIZE);
    expect(ids(slots).size).toBeGreaterThanOrEqual(5);
    expectNoTriples(slots);
    expectCaps(slots);
  });

  it('weak gate ignores spelling items', () => {
    const p = progress([
      ...['cat', 'dog', 'bird'].map((id) => seen(id, { strength: 0.65 })),
      ...['cat', 'dog', 'bird'].map((id) => seen(spellingId(id), { strength: 0.3 })),
    ]);
    const slots = composeRound(p, content, now, seeded(8), true);
    expect(slots.some((s) => s.introduce)).toBe(true);
  });

  it('introduces an unseen lower-level pattern after the level unlocked (C1)', () => {
    // Level 2 current; every L1 word seen and solid, p1 never introduced; L2 fully seen and not weak.
    const p = progress(
      [
        ...words1.map((id) => seen(id, { strength: 0.8 })),
        ...[...words2, 'p2-the-noun-is-color'].map((id) => seen(id, { strength: 0.5 })),
      ],
      2,
    );
    const slots = composeRound(p, content, now, seeded(4), true);
    expect(slots.some((s) => s.introduce && s.itemId === 'p1-it-is-a')).toBe(true);
  });

  it('current-level unseen items come before lower-level ones (C1)', () => {
    const p = progress(words1.slice(0, 5).map((id) => seen(id, { strength: 0.8 })), 2);
    const intro = composeRound(p, content, now, seeded(4), true).filter((s) => s.introduce);
    expect(intro.map((s) => s.itemId)).toEqual(expect.arrayContaining(words2.slice(0, 2)));
  });

  it('hangman is capped at 3 slots and never adjacent when other slots exist (I1)', () => {
    const p = progress([
      ...[...words1, 'p1-it-is-a'].map((id) => seen(id, { strength: 0.9 })),
      ...words1.map((id) => seen(spellingId(id), { strength: 0.3, due: now - 1 })),
    ]);
    for (let seed = 0; seed < 30; seed++) {
      const slots = composeRound(p, content, now, seeded(seed), true);
      expect(slots.filter((s) => s.game === 'balloon-hangman').length).toBeLessThanOrEqual(3);
      expectCaps(slots);
      expectNoTriples(slots);
    }
  });

  it('spelling items alternate balloon-hangman, unscramble and type-word; hangman stays capped', () => {
    const p = progress([
      ...[...words1, 'p1-it-is-a'].map((id) => seen(id, { strength: 0.9 })),
      ...words1.map((id) => seen(spellingId(id), { strength: 0.3, due: now - 1 })),
    ]);
    const games = new Set<string>();
    for (let seed = 0; seed < 30; seed++) {
      const slots = composeRound(p, content, now, seeded(seed), true);
      for (const s of slots) if (s.kind === 'spelling' && !s.introduce) {
        expect(['balloon-hangman', 'unscramble', 'type-word']).toContain(s.game);
        games.add(s.game);
      }
      for (const s of slots) if (s.kind !== 'spelling') expect(['unscramble', 'type-word']).not.toContain(s.game);
      expect(slots.filter((s) => s.game === 'balloon-hangman').length).toBeLessThanOrEqual(3);
      expectCaps(slots);
    }
    expect(games).toEqual(new Set(['balloon-hangman', 'unscramble', 'type-word']));
  });

  it('a pool of >= 6 items gives every item exactly one task slot', () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const p of [mixed, progress(words1.slice(0, 6).map((id) => seen(id, { strength: 0.5 })))]) {
        const slots = composeRound(p, content, now, seeded(seed), true);
        expect(ids(slots).size).toBeGreaterThanOrEqual(6);
        expect(Math.max(...taskCount(slots).values())).toBe(1);
      }
    }
  });
});

describe('gamesFor (new games)', () => {
  const all = new Set(content.levels.flatMap((l) => l.words).map((w) => w.id));
  const word = (id: string) => ({ id, kind: 'word' as const, level: content.levels.flatMap((l) => l.words).find((w) => w.id === id)!.level });
  const spell = (id: string) => ({ ...word(id), id: spellingId(id), kind: 'spelling' as const });

  it('feed: food nouns only, only with audio', () => {
    for (const id of ['apple', 'banana', 'milk', 'carrot']) {
      expect(gamesFor(word(id), content, true, all), id).toContain('feed');
      expect(gamesFor(word(id), content, false, all), id).not.toContain('feed');
    }
    for (const id of ['cat', 'sun', 'rain', 'red', 'run', 'mom', 'monday', 'today', 'park']) expect(gamesFor(word(id), content, true, all), id).not.toContain('feed');
  });

  it('feed is never scheduled without audio', () => {
    let saw = false;
    const words3 = content.levels[2].words.map((w) => w.id);
    for (let seed = 0; seed < 40; seed++) {
      const p = progress(words3.map((id) => seen(id, { strength: 0.3, due: now - 1 })), 3);
      expect(composeRound(p, content, now, seeded(seed), false).some((s) => s.game === 'feed')).toBe(false);
      saw ||= composeRound(p, content, now, seeded(seed), true).some((s) => s.game === 'feed');
    }
    expect(saw).toBe(true);
  });

  it('memory: word items whose level has >= 3 seen words (the item itself counts once seen)', () => {
    const lvl1 = (ids: string[]) => new Set(ids);
    expect(gamesFor(word('cat'), content, true, lvl1(['dog', 'bird']))).toContain('memory');
    expect(gamesFor(word('cat'), content, true, lvl1(['cat', 'dog', 'bird']))).toContain('memory');
    expect(gamesFor(word('cat'), content, true, lvl1(['cat', 'dog']))).not.toContain('memory');
    expect(gamesFor(word('cat'), content, true, lvl1(['dog', 'red', 'blue', 'apple']))).not.toContain('memory');
    expect(gamesFor(word('cat'), content, false, lvl1(['dog', 'bird']))).toContain('memory');
    expect(gamesFor(spell('cat'), content, true, all)).not.toContain('memory');
    expect(gamesFor(word('red'), content, true, all)).toContain('memory');
  });

  it('type-word: spelling items only, only with audio', () => {
    expect(gamesFor(spell('cat'), content, true, all)).toEqual(['balloon-hangman', 'unscramble', 'type-word']);
    expect(gamesFor(spell('cat'), content, false, all)).toEqual(['balloon-hangman', 'unscramble']);
    expect(gamesFor(word('cat'), content, true, all)).not.toContain('type-word');
  });

  it('type-word is never scheduled without audio', () => {
    const p = progress([
      ...[...words1, 'p1-it-is-a'].map((id) => seen(id, { strength: 0.9 })),
      ...words1.map((id) => seen(spellingId(id), { strength: 0.3, due: now - 1 })),
    ]);
    let saw = false;
    for (let seed = 0; seed < 30; seed++) {
      expect(composeRound(p, content, now, seeded(seed), false).some((s) => s.game === 'type-word')).toBe(false);
      saw ||= composeRound(p, content, now, seeded(seed), true).some((s) => s.game === 'type-word');
    }
    expect(saw).toBe(true);
  });

  const pattern = (id: string) => ({ id, kind: 'pattern' as const, level: content.levels.flatMap((l) => l.patterns).find((p) => p.id === id)!.level });
  const allPatterns = content.levels.flatMap((l) => l.patterns).map((p) => p.id);
  const allWords = content.levels.flatMap((l) => l.words);

  it('parrot needs >= 2 seen words in the item\'s level or its mixWith levels (the item counts)', () => {
    expect(gamesFor(word('cat'), content, true, new Set(['dog']))).toContain('parrot');
    expect(gamesFor(word('cat'), content, true, new Set(['red']))).toContain('parrot'); // level 2 mixes with 1
    expect(gamesFor(word('cat'), content, true, new Set(['cat']))).not.toContain('parrot');
    expect(gamesFor(word('cat'), content, true, new Set(['apple', 'mom']))).not.toContain('parrot');
  });

  it('stones only when some subject has a 3-sentence story of seen words (no confusable verbs)', () => {
    expect(gamesFor(pattern('p7-yesterday'), content, true, new Set(['mom', 'walk', 'talk', 'cook']))).toContain('stones');
    expect(gamesFor(pattern('p7-yesterday'), content, true, new Set(['dog', 'walk', 'wave', 'mom', 'walk']))).not.toContain('stones');
    expect(gamesFor(pattern('p7-yesterday'), content, true, new Set(['mom', 'laugh', 'smile', 'walk']))).not.toContain('stones');
    expect(gamesFor(pattern('p9-yesterday-place'), content, true, new Set(['dog', 'walk', 'park', 'beach', 'farm']))).toContain('stones');
  });

  it('parrot: every word item, only with audio; never patterns or spelling', () => {
    for (const w of allWords) {
      expect(gamesFor(word(w.id), content, true, all), w.id).toContain('parrot');
      expect(gamesFor(word(w.id), content, false, all), w.id).not.toContain('parrot');
    }
    for (const id of allPatterns) expect(gamesFor(pattern(id), content, true, all)).not.toContain('parrot');
    expect(gamesFor(spell('cat'), content, true, all)).not.toContain('parrot');
  });

  it('planner: day words only, only with audio', () => {
    for (const w of allWords) {
      const want = w.tags?.includes('day') === true;
      expect(gamesFor(word(w.id), content, true, all).includes('planner'), w.id).toBe(want);
      expect(gamesFor(word(w.id), content, false, all), w.id).not.toContain('planner');
    }
  });

  it('potion: patterns whose every template has >= 2 slots, only with audio', () => {
    const want = ['p2-the-noun-is-color', 'p4-he-she-likes', 'p5-can', 'p6-is-ing', 'p7-yesterday', 'p8-on-day-i', 'p9-adj-subj-ing-place', 'p9-yesterday-place'];
    for (const id of allPatterns) {
      expect(gamesFor(pattern(id), content, true, all).includes('potion'), id).toBe(want.includes(id));
      expect(gamesFor(pattern(id), content, false, all), id).not.toContain('potion');
    }
  });

  it('detective: patterns with a pictured subject and a VERB slot (p5, p6, p7, p9a, p9b), only with audio', () => {
    const want = ['p5-can', 'p6-is-ing', 'p7-yesterday', 'p9-adj-subj-ing-place', 'p9-yesterday-place'];
    for (const id of allPatterns) {
      expect(gamesFor(pattern(id), content, true, all).includes('detective'), id).toBe(want.includes(id));
      expect(gamesFor(pattern(id), content, false, all), id).not.toContain('detective');
    }
    for (const w of allWords) expect(gamesFor(word(w.id), content, true, all)).not.toContain('detective');
  });

  it('stones: past-tense patterns ({VERB+ed}) only; works without audio', () => {
    const want = ['p7-yesterday', 'p9-yesterday-place'];
    for (const id of allPatterns) {
      expect(gamesFor(pattern(id), content, true, all).includes('stones'), id).toBe(want.includes(id));
      expect(gamesFor(pattern(id), content, false, all).includes('stones'), id).toBe(want.includes(id));
    }
  });

  it('pattern and word introduce slots still use build-sentence / picture-match first', () => {
    expect(gamesFor(pattern('p7-yesterday'), content, true, all)[0]).toBe('build-sentence');
    expect(gamesFor(word('monday'), content, true, all)[0]).toBe('picture-match');
  });
});
