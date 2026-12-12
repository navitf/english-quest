/**
 * Tap-to-place tile ordering shared by build-sentence and unscramble. `slots[i]` is an index
 * into the tiles (tray/bag) array, or null when empty; indices keep duplicate tiles distinct.
 */
export type Slots = (number | null)[];

/** Puts tray tile `tile` into the first empty slot (no-op when full or already placed). */
export function placeTile(slots: Slots, tile: number): Slots {
  const i = slots.indexOf(null);
  if (i < 0 || slots.includes(tile)) return slots;
  return slots.map((s, j) => (j === i ? tile : s));
}

/** Empties slot `i`, returning its tile to the tray. */
export function unplaceTile(slots: Slots, i: number): Slots {
  return slots.map((s, j) => (j === i ? null : s));
}

export const isFull = (slots: Slots): boolean => slots.every((s) => s !== null);

/** Whether slot `i` holds a tile whose text matches `answer[i]`. */
export const rightAt = (slots: Slots, answer: string[], tiles: string[], i: number): boolean => {
  const s = slots[i];
  return s !== null && tiles[s] === answer[i];
};

/** Every slot filled with the right text, position by position. */
export const isCorrect = (slots: Slots, answer: string[], tiles: string[]): boolean =>
  slots.length === answer.length && answer.every((_, i) => rightAt(slots, answer, tiles, i));
