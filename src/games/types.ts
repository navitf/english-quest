import type { Word } from '../content/schema';
import type { Sentence } from '../engine/sentences';
import type { Cue } from '../engine/types';

export type Task =
  | { game: 'picture-match'; itemId: string; word: Word; choices: Cue[]; answer: number; speak: string; he: string }
  | {
      game: 'word-match';
      itemId: string;
      word: Word;
      cue: Cue;
      choices: string[];
      answer: number;
      speak: string;
      he: string;
      showPicture: boolean;
    }
  | {
      game: 'hear-and-tap';
      itemId: string;
      sentence: string;
      objects: { cue: Cue; correct: boolean }[];
      speak: string;
      he: string;
    }
  | { game: 'build-sentence'; itemId: string; sentence: Sentence; tiles: string[]; speak: string; he: string }
  | { game: 'balloon-hangman'; itemId: string; word: Word; cue: Cue; maxMisses: 6; he: string }
  | { game: 'unscramble'; itemId: string; word: Word; cue: Cue; letters: string[]; he: string };

export interface GameProps {
  task: Task;
  onResult: (r: 'correct' | 'wrong') => void;
  speak: (t: string) => void;
  he: string;
  /** Called when the child opens the Hebrew hint bubble (long-press), so the round can record a 'hint'. */
  onLookup?: () => void;
}
