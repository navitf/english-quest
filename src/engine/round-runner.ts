import type { Slot } from './scheduler';
import { applyResult } from './srs';
import type { ItemState, Mode, Result } from './types';

/** Hard cap on a round's length, re-queued slots included. */
export const MAX_ROUND_SLOTS = 12;

export interface RoundState {
  slots: Slot[];
  index: number;
  correct: number;
  wrong: number;
  /** Items that may not be re-queued again this round (already re-queued once, or hinted). */
  closed: string[];
}

export function startRound(slots: Slot[]): RoundState {
  return { slots, index: 0, correct: 0, wrong: 0, closed: [] };
}

export const isFinished = (st: RoundState) => st.index >= st.slots.length;

/**
 * Records a task result and moves on. A wrong answer re-queues the item two slots later
 * (or at the end) one mode easier, unless it is already queued later in the round, it was
 * already re-queued (or hinted) this round, or the round already has MAX_ROUND_SLOTS slots.
 */
export function advance(st: RoundState, r: 'correct' | 'wrong'): RoundState {
  const cur = st.slots[st.index];
  let slots = st.slots;
  let closed = st.closed;
  if (r === 'wrong' && cur && !closed.includes(cur.itemId) && slots.length < MAX_ROUND_SLOTS) {
    const queued = slots.some((s, i) => i > st.index && s.itemId === cur.itemId);
    if (!queued) {
      const copy: Slot = { ...cur, mode: Math.max(0, cur.mode - 1) as Mode, introduce: false };
      const at = Math.min(st.index + 2, slots.length);
      slots = [...slots.slice(0, at), copy, ...slots.slice(at)];
      closed = [...closed, cur.itemId];
    }
  }
  return {
    slots,
    closed,
    index: st.index + 1,
    correct: st.correct + (r === 'correct' ? 1 : 0),
    wrong: st.wrong + (r === 'wrong' ? 1 : 0),
  };
}

/** Moves past an introduce slot without counting a result. */
export function advanceIntro(st: RoundState): RoundState {
  return { ...st, index: st.index + 1 };
}

/**
 * After a Hebrew lookup: removes the item's remaining slots after the current one (it comes back
 * next round) and stops it being re-queued this round.
 */
export function dropLaterSlots(st: RoundState, itemId: string): RoundState {
  const slots = st.slots.filter((s, i) => i <= st.index || s.itemId !== itemId);
  const closed = st.closed.includes(itemId) ? st.closed : [...st.closed, itemId];
  return { ...st, slots, closed };
}

/**
 * Applies a result with in-round spacing: only the FIRST graded answer ('correct' or 'wrong')
 * per item in a round moves streak, due, mode and raises strength. Later correct answers in the
 * same round are practice and leave the state unchanged; a wrong answer always applies.
 * 'introduced' and 'hint' always apply and do not count as graded. Pure: returns a new set.
 */
export function gradeOnceInRound(
  state: ItemState,
  r: Result,
  now: number,
  round: number,
  graded: ReadonlySet<string>,
): { state: ItemState; graded: Set<string> } {
  const next = new Set(graded);
  if (r === 'correct' || r === 'wrong') {
    const first = !graded.has(state.id);
    next.add(state.id);
    if (r === 'correct' && !first) return { state, graded: next };
  }
  return { state: applyResult(state, r, now, round), graded: next };
}
