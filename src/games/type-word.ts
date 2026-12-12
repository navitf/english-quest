export type LetterMark = 'right' | 'wrong';

/** Each typed letter against the word at the same position (lowercase: "Monday" is m-o-n-d-a-y). */
export const letterMarks = (typed: string[], word: string): LetterMark[] => {
  const w = word.toLowerCase();
  return typed.map((ch, i) => (ch.toLowerCase() === w[i] ? 'right' : 'wrong'));
};

/** Every slot filled with the right letter. */
export const allRight = (typed: string[], word: string): boolean =>
  typed.length === word.length && letterMarks(typed, word).every((m) => m === 'right');

/** The letters shown when the word is revealed: as written ("Monday"), not lowercased. */
export const revealLetters = (word: string): string[] => [...word];
