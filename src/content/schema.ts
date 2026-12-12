export type Pos = 'noun' | 'adj';
export interface Word {
  id: string;
  en: string;
  he: string;
  pos: Pos;
  gender?: 'm' | 'f'; // nouns only
  heF?: string; // adjectives: feminine Hebrew form
  hePlural?: string; // countable nouns
  plural?: string; // English irregular plural (e.g. "fish")
  countable?: boolean; // default true for nouns
  likesSingular?: boolean; // "I like {NOUN+s}" stays singular: "I like pizza" / "אני אוהבת פיצה"
  image: string; // "emoji:1f408" | "swatch:#d62828"
  level: number;
}
export interface Template {
  en: string[];
  he: string; // tokens; see Task 5 for slot syntax
  slots: Record<string, { pos: Pos; countable?: boolean }>;
}
export interface Pattern {
  id: string;
  name: string;
  level: number;
  templates: Template[];
  heExplain: string;
}
export type GameId =
  | 'picture-match'
  | 'word-match'
  | 'hear-and-tap'
  | 'build-sentence'
  | 'balloon-hangman';
export interface Level {
  level: number;
  name: string;
  words: Word[];
  patterns: Pattern[];
  games: GameId[];
}
export interface Content {
  version: number;
  levels: Level[];
}
