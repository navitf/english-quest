import type { Word } from '../content/schema';
import type { Sentence } from '../engine/sentences';
import type { Cue, Mode } from '../engine/types';
import type { Progress } from '../storage/progress-store';

export type CompanionKind = NonNullable<Progress['companion']>['kind'];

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
  | { game: 'unscramble'; itemId: string; word: Word; cue: Cue; letters: string[]; he: string }
  | {
      game: 'feed';
      itemId: string;
      word: Word;
      /** Four floating items, exactly one correct. */
      items: { cue: Cue; correct: boolean }[];
      /** The spoken (never written) sentence: "I want the red apple!". */
      speak: string;
      /** Spoken on a correct tap: "Yum! The red apple!". */
      yes: string;
      /** Spoken when the right item glows after a wrong tap: "The red apple!". */
      answerText: string;
      he: string;
    }
  | {
      game: 'memory';
      itemId: string;
      word: Word;
      /** Shuffled cards: per word one picture card and one word card (English only). */
      cards: { wordId: string; en: string; face: 'picture' | 'word'; cue: Cue }[];
      speak: string;
      he: string;
    }
  | {
      game: 'type-word';
      itemId: string;
      word: Word;
      cue: Cue;
      /** The small picture shows in modes 0-1; mode 2 is sound only. */
      showPicture: boolean;
      he: string;
    }
  | {
      game: 'parrot';
      itemId: string;
      word: Word;
      /** The spoken order (2, 3 or 4 words by mode): the target and other seen words. */
      sequence: { id: string; en: string }[];
      /** Six shuffled pictures: the sequence words plus fillers. */
      pictures: { id: string; cue: Cue }[];
      he: string;
    }
  | {
      game: 'potion';
      itemId: string;
      sentence: Sentence;
      /** The sentence in template order: fixed labels ("The", "is", "in the") and shelf positions. */
      parts: ({ label: string } | { shelf: number })[];
      /** One shelf per slot, in template order; three bottles each, exactly one correct. */
      shelves: { slot: string; bottles: { wordId: string; cue: Cue; correct: boolean }[] }[];
      speak: string;
      he: string;
      /** Mode 0 also shows the sentence. */
      showText: boolean;
    }
  | {
      game: 'detective';
      itemId: string;
      sentence: Sentence;
      /** Six composed tiles (subject + verb badge [+ place badge]); exactly one matches the sentence. */
      suspects: { cue: Cue; correct: boolean }[];
      speak: string;
      he: string;
      showText: boolean;
    }
  | {
      game: 'stones';
      itemId: string;
      /** Three sentences, same subject and template, in story order. */
      story: Sentence[];
      /** The story pictures, in story order (verb picture, place badge where the template has one). */
      pictures: Cue[];
      /** The three sentence texts, shuffled (never already in story order). */
      tiles: string[];
      /** "What did the dog do yesterday?" */
      speak: string;
      he: string;
    }
  | {
      game: 'planner';
      itemId: string;
      /** The target day. */
      word: Word;
      sentence: Sentence;
      /** The verb's picture, to be put on the right day. */
      cue: Cue;
      /** All seven calendar cards, Sunday first; exactly one correct. */
      days: { wordId: string; cue: Cue; correct: boolean }[];
      speak: string;
      he: string;
      showText: boolean;
    };

export interface GameProps {
  task: Task;
  onResult: (r: 'correct' | 'wrong') => void;
  /** Resolves when the reading ends (audio providers return a promise). */
  speak: (t: string) => void | Promise<void>;
  he: string;
  /** Called when the child opens the Hebrew hint bubble (long-press), so the round can record a 'hint'. */
  onLookup?: () => void;
  /** The child's companion (set by Round); games that show it fall back to the cat. */
  companionKind?: CompanionKind;
}
