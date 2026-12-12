export type Outcome = 'correct' | 'wrong';

/** Delay between a correct choice and reporting it, so the sparkle and "Yes!" can play. */
export const RESULT_DELAY_MS = 900;

export function reveal(correctIndex: number, chosenIndex: number): Outcome {
  return correctIndex === chosenIndex ? 'correct' : 'wrong';
}

/** CSS classes for choice `i` given the first choice made (null = none yet). */
export function choiceClass(state: { chosen: number | null; correct: number }, i: number): string {
  const { chosen, correct } = state;
  if (chosen === null) return '';
  if (chosen === correct) return i === correct ? 'glow sparkle' : '';
  if (i === chosen) return 'dim';
  if (i === correct) return 'glow';
  return '';
}
