/**
 * Memory pairs board. `pairs[i]` is card i's pair key (two cards share each key). `up` holds the
 * face-up cards not yet matched (at most two); a mismatched pair stays up until `hide`.
 */
export interface MemoryState {
  pairs: string[];
  up: number[];
  matched: number[];
  misses: number;
}

export const newBoard = (pairs: string[]): MemoryState => ({ pairs, up: [], matched: [], misses: 0 });

/** Turns card `i` face up; a second card either matches (both stay up) or counts a mismatch. No-op when not allowed. */
export function flip(s: MemoryState, i: number): MemoryState {
  if (i < 0 || i >= s.pairs.length || s.matched.includes(i) || s.up.includes(i) || s.up.length >= 2) return s;
  const up = [...s.up, i];
  if (up.length < 2) return { ...s, up };
  const [a, b] = up;
  if (s.pairs[a] === s.pairs[b]) return { ...s, up: [], matched: [...s.matched, a, b] };
  return { ...s, up, misses: s.misses + 1 };
}

/** Turns a mismatched pair face down again. */
export const hide = (s: MemoryState): MemoryState => (s.up.length === 0 ? s : { ...s, up: [] });

export const isSolved = (s: MemoryState): boolean => s.matched.length === s.pairs.length;

export const mismatches = (s: MemoryState): number => s.misses;

/** Solved with at most pairs − 1 mismatches counts as correct (2 for 3 pairs, 3 for 4). */
export const maxMismatches = (pairs: number): number => pairs - 1;
