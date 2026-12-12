import { describe, expect, it } from 'vitest';
import {
  advance,
  advanceIntro,
  dropLaterSlots,
  gradeOnceInRound,
  isFinished,
  MAX_ROUND_SLOTS,
  startRound,
} from './round-runner';
import type { Slot } from './scheduler';
import { INTERVALS_MS, newItem } from './srs';

const slot = (itemId: string, mode: Slot['mode'] = 2, introduce = false): Slot => ({
  itemId,
  kind: 'word',
  mode,
  game: 'picture-match',
  introduce,
});

describe('round-runner', () => {
  it('wrong re-queues the item two slots later at a lower mode', () => {
    const st = startRound([slot('a', 2), slot('b'), slot('c'), slot('d')]);
    const next = advance(st, 'wrong');
    expect(next.index).toBe(1);
    expect(next.wrong).toBe(1);
    expect(next.correct).toBe(0);
    expect(next.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'a', 'c', 'd']);
    expect(next.slots[2]).toMatchObject({ itemId: 'a', mode: 1, introduce: false });
    expect(st.slots).toHaveLength(4); // pure
  });

  it('wrong at the last slot appends', () => {
    let st = startRound([slot('a'), slot('b', 0)]);
    st = advance(st, 'correct');
    st = advance(st, 'wrong');
    expect(st.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'b']);
    expect(st.slots[2].mode).toBe(0);
    expect(st.index).toBe(2);
    expect(isFinished(st)).toBe(false);
  });

  it('item is not re-queued twice', () => {
    let st = startRound([slot('a', 2), slot('b'), slot('c')]);
    st = advance(st, 'wrong'); // a, b, a, c
    st = advance(st, 'correct'); // at b
    st = advance(st, 'wrong'); // at the a copy: already re-queued once this round -> no new slot
    expect(st.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'a', 'c']);
    // an item already queued later is not re-queued either
    const st2 = advance(startRound([slot('a'), slot('b'), slot('a')]), 'wrong');
    expect(st2.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'a']);
  });

  it('a round never grows past MAX_ROUND_SLOTS', () => {
    let st = startRound('abcdefghij'.split('').map((id) => slot(id)));
    while (!isFinished(st)) st = advance(st, 'wrong');
    expect(MAX_ROUND_SLOTS).toBe(12);
    expect(st.slots).toHaveLength(12);
    expect(st.wrong).toBe(12);
  });

  it('dropLaterSlots removes only the later slots of that item and blocks its re-queue', () => {
    let st = startRound([slot('a'), slot('b'), slot('a'), slot('c'), slot('a')]);
    st = advance(st, 'correct'); // at b
    st = advance(st, 'correct'); // at a (index 2)
    const d = dropLaterSlots(st, 'a');
    expect(d.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'a', 'c']);
    expect(d.index).toBe(2);
    const w = advance(d, 'wrong');
    expect(w.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'a', 'c']);
    expect(st.slots).toHaveLength(5); // pure
  });

  it('round ends when index reaches slots.length', () => {
    let st = startRound([slot('a'), slot('b')]);
    expect(isFinished(st)).toBe(false);
    st = advance(st, 'correct');
    st = advance(st, 'correct');
    expect(isFinished(st)).toBe(true);
    expect(st.correct).toBe(2);
    expect(isFinished(startRound([]))).toBe(true);
  });

  it('advanceIntro does not count', () => {
    const st = advanceIntro(startRound([slot('a', 0, true), slot('a')]));
    expect(st).toMatchObject({ index: 1, correct: 0, wrong: 0 });
    expect(st.slots).toHaveLength(2);
  });

  it('gradeOnceInRound: only the first graded answer per item moves the schedule', () => {
    const now = 1_000_000;
    let g = new Set<string>();
    let s = { ...newItem('cat', 'word'), seen: true };
    ({ state: s, graded: g } = gradeOnceInRound(s, 'introduced', now, 0, g));
    expect(g.has('cat')).toBe(false);
    ({ state: s, graded: g } = gradeOnceInRound(s, 'correct', now, 0, g));
    const afterFirst = s;
    expect(s.streak).toBe(1);
    for (let i = 0; i < 3; i++) ({ state: s, graded: g } = gradeOnceInRound(s, 'correct', now, 0, g));
    expect(s).toEqual(afterFirst);
    expect(s.strength).toBeLessThan(0.7);
    expect(s.due).toBeLessThanOrEqual(now + INTERVALS_MS[1]);
    // a wrong answer always applies
    ({ state: s, graded: g } = gradeOnceInRound(s, 'wrong', now, 0, g));
    expect(s.strength).toBeCloseTo(afterFirst.strength * 0.6);
    expect(s.due).toBe(now);
    // a fresh round grades again
    const next = gradeOnceInRound(s, 'correct', now, 1, new Set());
    expect(next.state.streak).toBe(1);
    expect(next.state.strength).toBeGreaterThan(s.strength);
  });
});
