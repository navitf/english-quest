import { describe, expect, it } from 'vitest';
import { advance, advanceIntro, isFinished, startRound } from './round-runner';
import type { Slot } from './scheduler';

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
    st = advance(st, 'wrong'); // at a (copy, last a) -> re-queued again since no later a
    expect(st.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'a', 'c', 'a']);
    const st2 = advance(startRound([slot('a'), slot('b'), slot('a')]), 'wrong');
    expect(st2.slots.map((s) => s.itemId)).toEqual(['a', 'b', 'a']);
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
});
