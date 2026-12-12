import { describe, expect, it } from 'vitest';
import rawContent from '../content/content.json';
import type { Content } from '../content/schema';
import { finishRound } from '../screens/round-finish';
import { defaultProgress, type Progress } from '../storage/progress-store';
import { seeded } from './rng';
import { advance, advanceIntro, dropLaterSlots, gradeOnceInRound, isFinished, startRound } from './round-runner';
import { composeRound, materializeItems, type Slot } from './scheduler';
import { buildTask } from './task-builder';
import { isLevelComplete, levelItemIds } from './unlock';

const content = rawContent as unknown as Content;
const DAY = 86_400_000;

/** What the simulated child does on a task slot. */
type Answer = 'correct' | 'wrong' | 'hint-correct' | 'hint-wrong';
type Policy = (slot: Slot, index: number) => Answer;
const allCorrect: Policy = () => 'correct';

interface Played {
  p: Progress;
  before: Progress;
  slots: Slot[];
  touched: Set<string>;
  hinted: Set<string>;
}

/** Plays one full round the way Round.tsx does (grade-once, hint bookkeeping, re-queue). */
function playRound(p0: Progress, now: number, policy: Policy = allCorrect): Played {
  const rnd = seeded(now);
  let p: Progress = { ...p0, items: materializeItems(p0, content) };
  const before = p;
  let st = startRound(composeRound(p, content, now, rnd, true));
  let graded = new Set<string>();
  const hinted = new Set<string>();
  const touched = new Set<string>();
  const record = (id: string, r: 'correct' | 'wrong' | 'hint' | 'introduced') => {
    const g = gradeOnceInRound(p.items[id], r, now, p.round, graded);
    graded = g.graded;
    p = { ...p, items: { ...p.items, [id]: g.state } };
  };
  while (!isFinished(st)) {
    const slot = st.slots[st.index];
    touched.add(slot.itemId);
    if (slot.introduce) {
      record(slot.itemId, 'introduced');
      st = advanceIntro(st);
      continue;
    }
    const seen = new Set(Object.values(p.items).filter((s) => s.seen).map((s) => s.id));
    const task = buildTask(slot, content, seen, rnd, true);
    expect(task.itemId).toBe(slot.itemId);
    const a = policy(slot, st.index);
    if (a.startsWith('hint') && !hinted.has(slot.itemId)) {
      hinted.add(slot.itemId);
      record(slot.itemId, 'hint');
      st = dropLaterSlots(st, slot.itemId);
    }
    const r = a.endsWith('wrong') ? 'wrong' : 'correct';
    record(slot.itemId, r);
    st = advance(st, r);
  }
  const p1 = finishRound(p, content, st.correct, 60_000, new Date(now)).progress;
  return { p: p1, before, slots: st.slots, touched, hinted };
}

interface SimRound {
  round: number;
  level: number;
  slots: Slot[];
}

/** `n` all-correct rounds, `perDay` per day, 3 hours apart. */
function simulate(n: number, perDay = 3) {
  const start = new Date(2026, 11, 12, 9).getTime();
  let p = defaultProgress(content.version);
  const rounds: SimRound[] = [];
  const unlockedAt: Record<number, number> = {};
  const introducedAt: Record<string, number> = {};
  for (let r = 0; r < n; r++) {
    const now = start + Math.floor(r / perDay) * DAY + (r % perDay) * 3 * 3_600_000;
    const level = p.currentLevel;
    const out = playRound(p, now);
    p = out.p;
    rounds.push({ round: r + 1, level, slots: out.slots });
    for (const id of content.levels.flatMap((l) => l.patterns.map((x) => x.id)))
      if (p.items[id]?.seen && introducedAt[id] === undefined) introducedAt[id] = r + 1;
    if (p.currentLevel > level) unlockedAt[p.currentLevel] = r + 1;
  }
  return { p, rounds, unlockedAt, introducedAt };
}

const hangmen = (slots: Slot[]) => slots.filter((s) => !s.introduce && s.game === 'balloon-hangman').length;
const distinctGames = (slots: Slot[]) => new Set(slots.filter((s) => !s.introduce).map((s) => s.game)).size;
const maxPerItem = (slots: Slot[]) => {
  const m = new Map<string, number>();
  for (const s of slots) m.set(s.itemId, (m.get(s.itemId) ?? 0) + 1);
  return Math.max(0, ...m.values());
};

describe('round flow (integration)', () => {
  const start = new Date(2026, 11, 12, 10).getTime();

  it('one all-correct round: items seen, strengths up, level not complete', () => {
    const { p, touched, before } = playRound(defaultProgress(content.version), start);
    expect(touched.size).toBeGreaterThan(0);
    for (const id of touched) expect(p.items[id].seen).toBe(true);
    const tasked = [...touched].filter((id) => p.items[id].strength > before.items[id].strength);
    expect(tasked.length).toBeGreaterThan(0);
    expect(isLevelComplete(p, content, 1)).toBe(false);
    expect(p.round).toBe(1);
    expect(p.stars).toBeGreaterThan(0);
    expect(Object.values(p.playLog)).toEqual([60_000]);
  });

  it('C2: a fresh all-correct round leaves every new item weak, streak <= 1, due within a day', () => {
    const { p, touched } = playRound(defaultProgress(content.version), start);
    for (const id of touched) {
      const s = p.items[id];
      expect(s.strength, id).toBeLessThan(0.7);
      expect(s.streak, id).toBeLessThanOrEqual(1);
      expect(s.due, id).toBeLessThanOrEqual(start + DAY);
      expect(s.mode, id).toBe(0);
    }
  });

  it('wrong answers: strength drops, item re-queued once, round stays <= 12 slots', () => {
    const { p, slots, before } = playRound(defaultProgress(content.version), start, () => 'wrong');
    expect(slots.length).toBeLessThanOrEqual(12);
    for (const id of new Set(slots.map((s) => s.itemId))) {
      expect(p.items[id].strength).toBeLessThan(before.items[id].strength);
      expect(p.items[id].mode).toBe(0);
      expect(p.items[id].streak).toBe(0);
    }
    // the missed items come back in the next round
    const r2 = playRound(p, start + 3_600_000);
    for (const id of new Set(slots.map((s) => s.itemId))) expect(r2.touched.has(id)).toBe(true);
  });

  it('hint: recorded once, later slots of the item dropped, deferred to the next round', () => {
    // Warm up so the round has several seen items.
    let p = defaultProgress(content.version);
    for (let r = 0; r < 3; r++) p = playRound(p, start + r * 3_600_000).p;
    let target: string | null = null;
    const out = playRound(p, start + 4 * 3_600_000, (slot) => {
      target ??= slot.itemId;
      return slot.itemId === target ? 'hint-correct' : 'correct';
    });
    expect(target).not.toBeNull();
    const id = target!;
    expect(out.hinted.has(id)).toBe(true);
    const idx = out.slots.findIndex((s) => s.itemId === id && !s.introduce);
    expect(out.slots.slice(idx + 1).some((s) => s.itemId === id)).toBe(false);
    expect(out.p.items[id].notBeforeRound).toBe(p.round + 1);
    // excluded while still in the hinted round's number, eligible again from the next round
    const same = composeRound({ ...out.p, round: p.round }, content, start, seeded(1), true);
    expect(same.some((s) => s.itemId === id)).toBe(false);
  });

  it('40-round all-correct simulation: level 2 unlocks, patterns introduced first, rounds stay varied', () => {
    const { p, rounds, unlockedAt, introducedAt } = simulate(40);
    const sizes = rounds.map((r) => r.slots.length);
    console.log(
      `[sim] 40 rounds (3/day), ${content.levels.length} levels: unlocked ` +
        content.levels.slice(1).map((l) => `L${l.level}@${unlockedAt[l.level] ?? '-'}`).join(' ') +
        '; introduced ' +
        content.levels.flatMap((l) => l.patterns).map((x) => `${x.id.split('-')[0]}@${introducedAt[x.id] ?? '-'}`).join(' ') +
        `; slots/round min=${Math.min(...sizes)} max=${Math.max(...sizes)}; ` +
        `max hangman/round=${Math.max(...rounds.map((r) => hangmen(r.slots)))}, ` +
        `max same-item/round=${Math.max(...rounds.map((r) => maxPerItem(r.slots)))}; final level ${p.currentLevel}`,
    );
    for (const r of rounds) {
      // all correct: no re-queues; rounds are 6-10 slots, never padded with repeats
      expect(r.slots.length, `round ${r.round}`).toBeGreaterThanOrEqual(6);
      expect(r.slots.length, `round ${r.round}`).toBeLessThanOrEqual(10);
      expect(hangmen(r.slots), `round ${r.round}`).toBeLessThanOrEqual(3);
      // audio on: word items have 3 games, so no single game may fill the whole round
      expect(distinctGames(r.slots), `round ${r.round}`).toBeGreaterThanOrEqual(2);
      // an item appears at most twice (introduce + task); a word and its spelling never share a round
      expect(maxPerItem(r.slots), `round ${r.round}`).toBeLessThanOrEqual(2);
      const fams = new Set(r.slots.map((s) => s.itemId.replace(/^spell:/, '')));
      expect(fams.size, `round ${r.round}`).toBe(new Set(r.slots.map((s) => s.itemId)).size);
    }
    expect(p.currentLevel).toBeGreaterThanOrEqual(2);
    expect(introducedAt['p1-it-is-a']).toBeDefined();
    expect(introducedAt['p1-it-is-a']).toBeLessThanOrEqual(unlockedAt[2]);
    // each level's pattern is introduced before the next level opens (focus follows auto-advance)
    for (const l of content.levels)
      for (const x of l.patterns)
        if (unlockedAt[l.level + 1]) expect(introducedAt[x.id], x.id).toBeLessThanOrEqual(unlockedAt[l.level + 1]);
    // levels open in order
    const opened = Object.keys(unlockedAt).map(Number);
    for (const lv of opened) if (lv > 2) expect(unlockedAt[lv - 1], `L${lv}`).toBeLessThan(unlockedAt[lv]);
    // every level-1 item was introduced before level 2 opened
    for (const id of levelItemIds(content, 1)) expect(p.items[id].seen, id).toBe(true);
  });
});
