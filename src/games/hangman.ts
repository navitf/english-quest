export interface HangmanState {
  word: string;
  guessed: Set<string>;
  misses: number;
  maxMisses: number;
}

const isLetter = (ch: string) => /^[a-z]$/.test(ch);
const letters = (word: string) => [...word.toLowerCase()];

/** Apply one guess. Non-letters and repeat guesses leave the state unchanged. */
export function guess(s: HangmanState, ch: string): HangmanState {
  const c = ch.toLowerCase();
  if (!isLetter(c) || s.guessed.has(c) || status(s) !== 'playing') return s;
  const guessed = new Set(s.guessed).add(c);
  const hit = letters(s.word).includes(c);
  return { ...s, guessed, misses: hit ? s.misses : s.misses + 1 };
}

/** One entry per character: the letter if guessed, '_' if not. Non-letters show as-is. */
export function masked(s: HangmanState): string[] {
  return letters(s.word).map((c) => (!isLetter(c) || s.guessed.has(c) ? c : '_'));
}

export function status(s: HangmanState): 'playing' | 'won' | 'lost' {
  if (letters(s.word).every((c) => !isLetter(c) || s.guessed.has(c))) return 'won';
  if (s.misses >= s.maxMisses) return 'lost';
  return 'playing';
}
