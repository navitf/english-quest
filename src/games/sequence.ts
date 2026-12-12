/**
 * Simon the parrot: tap the pictures in the spoken order. `done` counts the pictures already
 * tapped in order; a wrong tap counts a miss and keeps the progress.
 */
export interface SequenceState {
  order: string[];
  done: number;
  misses: number;
}

export const newSequence = (order: string[]): SequenceState => ({ order, done: 0, misses: 0 });

export const isComplete = (s: SequenceState): boolean => s.done >= s.order.length;

/** The id the next tap should hit, or null once the sequence is complete. */
export const nextExpected = (s: SequenceState): string | null => (isComplete(s) ? null : s.order[s.done]);

/** 1-based number badge of a picture already tapped in order, else null. */
export const position = (s: SequenceState, id: string): number | null => {
  const i = s.order.indexOf(id);
  return i >= 0 && i < s.done ? i + 1 : null;
};

/** Tapping `id`: the expected one advances, an already-numbered one is ignored, any other is a miss. */
export function tap(s: SequenceState, id: string): SequenceState {
  if (isComplete(s) || position(s, id) !== null) return s;
  if (id === nextExpected(s)) return { ...s, done: s.done + 1 };
  return { ...s, misses: s.misses + 1 };
}

/**
 * Says `words` one by one, waiting for each reading (`speak` may return a promise) and then `gapMs`.
 * Checks `alive()` after every await and stops as soon as it is false. Resolves true when every word
 * was said.
 */
export async function recite(
  words: string[],
  speak: (w: string) => void | Promise<void>,
  wait: (ms: number) => Promise<void>,
  alive: () => boolean,
  gapMs: number,
): Promise<boolean> {
  for (const w of words) {
    if (!alive()) return false;
    await speak(w);
    if (!alive()) return false;
    await wait(gapMs);
    if (!alive()) return false;
  }
  return true;
}
