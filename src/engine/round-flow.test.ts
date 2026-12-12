import { describe, expect, it } from 'vitest';
import rawContent from '../content/content.json';
import type { Content } from '../content/schema';
import { finishRound } from '../screens/round-finish';
import { defaultProgress, type Progress } from '../storage/progress-store';
import { seeded } from './rng';
import { advance, advanceIntro, isFinished, startRound } from './round-runner';
import { composeRound, materializeItems } from './scheduler';
import { applyResult } from './srs';
import { buildTask } from './task-builder';
import { isLevelComplete, levelItemIds } from './unlock';

const content = rawContent as unknown as Content;

/** Plays one full round answering everything correctly, the way Round.tsx does. */
function playRound(p0: Progress, now: number): { p: Progress; touched: Set<string>; before: Progress } {
  const rnd = seeded(now);
  let p: Progress = { ...p0, items: materializeItems(p0, content) };
  const before = p;
  let st = startRound(composeRound(p, content, now, rnd, true));
  const touched = new Set<string>();
  while (!isFinished(st)) {
    const slot = st.slots[st.index];
    const state = p.items[slot.itemId];
    touched.add(slot.itemId);
    if (slot.introduce) {
      p = { ...p, items: { ...p.items, [slot.itemId]: applyResult(state, 'introduced', now, p.round) } };
      st = advanceIntro(st);
      continue;
    }
    const seen = new Set(Object.values(p.items).filter((s) => s.seen).map((s) => s.id));
    const task = buildTask(slot, content, seen, rnd);
    expect(task.itemId).toBe(slot.itemId);
    p = { ...p, items: { ...p.items, [slot.itemId]: applyResult(state, 'correct', now, p.round) } };
    st = advance(st, 'correct');
  }
  return { p: finishRound(p, content, st.correct, 60_000, new Date(now)).progress, touched, before };
}

describe('round flow (integration)', () => {
  const start = new Date(2026, 11, 12, 10).getTime();

  it('one all-correct round: items seen, strengths up, level not complete', () => {
    const { p, touched, before } = playRound(defaultProgress(content.version), start);
    expect(touched.size).toBeGreaterThan(0);
    for (const id of touched) {
      expect(p.items[id].seen).toBe(true);
    }
    const tasked = [...touched].filter((id) => p.items[id].strength > before.items[id].strength);
    expect(tasked.length).toBeGreaterThan(0);
    expect(isLevelComplete(p, content, 1)).toBe(false);
    expect(p.round).toBe(1);
    expect(p.stars).toBeGreaterThan(0);
    expect(Object.values(p.playLog)).toEqual([60_000]);
  });

  it('repeated all-correct rounds complete level 1 and unlock the rug', () => {
    let p = defaultProgress(content.version);
    const unlocks: string[] = [];
    let rounds = 0;
    for (let r = 0; r < 8; r++) {
      p = playRound(p, start + r * 3_600_000).p;
      rounds++;
      unlocks.push(...p.unlocked.filter((u) => !unlocks.includes(u)));
      if (p.currentLevel > 1) break;
    }
    const solid = levelItemIds(content, 1).filter((id) => p.items[id].strength >= 0.7).length;
    expect(isLevelComplete(p, content, 1), `after ${rounds} rounds solid=${solid}`).toBe(true);
    expect(unlocks[0]).toBe('rug');
  });
});
