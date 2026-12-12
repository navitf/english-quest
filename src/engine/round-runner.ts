import type { Slot } from './scheduler';
import type { Mode } from './types';

export interface RoundState {
  slots: Slot[];
  index: number;
  correct: number;
  wrong: number;
}

export function startRound(slots: Slot[]): RoundState {
  return { slots, index: 0, correct: 0, wrong: 0 };
}

export const isFinished = (st: RoundState) => st.index >= st.slots.length;

/**
 * Records a task result and moves on. A wrong answer re-queues the item two slots later
 * (or at the end) one mode easier, unless it is already queued later in the round.
 */
export function advance(st: RoundState, r: 'correct' | 'wrong'): RoundState {
  const cur = st.slots[st.index];
  let slots = st.slots;
  if (r === 'wrong' && cur) {
    const queued = slots.some((s, i) => i > st.index && s.itemId === cur.itemId);
    if (!queued) {
      const copy: Slot = { ...cur, mode: Math.max(0, cur.mode - 1) as Mode, introduce: false };
      const at = Math.min(st.index + 2, slots.length);
      slots = [...slots.slice(0, at), copy, ...slots.slice(at)];
    }
  }
  return {
    slots,
    index: st.index + 1,
    correct: st.correct + (r === 'correct' ? 1 : 0),
    wrong: st.wrong + (r === 'wrong' ? 1 : 0),
  };
}

/** Moves past an introduce slot without counting a result. */
export function advanceIntro(st: RoundState): RoundState {
  return { ...st, index: st.index + 1 };
}
