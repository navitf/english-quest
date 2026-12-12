import type { Word } from '../content/schema';
import type { Sentence } from '../engine/sentences';
import type { Cue, Mode } from '../engine/types';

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
  | {
      game: 'sentence-pick';
      itemId: string;
      sentence: Sentence;
      /** Three sentence texts: the spoken one and two one-slot changes of it. */
      choices: string[];
      answer: number;
      speak: string;
      he: string;
      /** Mode 0 shows a larger picture and reads the sentence twice. */
      mode: Mode;
    }
  | { game: 'balloon-hangman'; itemId: string; word: Word; cue: Cue; maxMisses: 6; he: string }
  | { game: 'unscramble'; itemId: string; word: Word; cue: Cue; letters: string[]; he: string };

export interface GameProps {
  task: Task;
  onResult: (r: 'correct' | 'wrong') => void;
  /** Resolves when the reading ends (audio providers return a promise). */
  speak: (t: string) => void | Promise<void>;
  he: string;
  /** Called when the child opens the Hebrew hint bubble (long-press), so the round can record a 'hint'. */
  onLookup?: () => void;
}
