export type Pos = 'noun' | 'adj' | 'verb';
export interface Word {
  id: string;
  en: string;
  he: string; // verbs: present masculine
  pos: Pos;
  gender?: 'm' | 'f'; // nouns only
  heF?: string; // adjectives and verbs (present): feminine Hebrew form
  tags?: string[]; // nouns: 'animate' (animals, people), 'person' (people), 'day' (Sunday…Saturday), 'time' (today, morning, night), 'place', 'food' (things the companion can eat)
  enS?: string; // verbs: third person singular ("runs")
  enIng?: string; // verbs: "running"
  enEd?: string; // verbs: regular past ("walked")
  heInf?: string; // verbs: infinitive ("לרוץ")
  hePast?: string; // verbs: past masculine (with enEd)
  hePastF?: string; // verbs: past feminine (with enEd)
  subjectTag?: string; // verbs: the subject must carry this tag ("read" needs a person)
  hePlural?: string; // countable nouns
  plural?: string; // English irregular plural (e.g. "fish")
  countable?: boolean; // default true for nouns
  prep?: 'in' | 'on'; // nouns (places): English preposition for `{X.prep}` ("on the farm")
  likesSingular?: boolean; // "I like {NOUN+s}" stays singular: "I like pizza" / "אני אוהבת פיצה"
  image: string; // "emoji:1f408" | "emoji:1f9d1-200d-1f3eb" | "swatch:#d62828" | "cal:2" (calendar card, day 2 = Monday)
  level: number;
}
export interface SlotSpec {
  pos: Pos;
  countable?: boolean;
  tag?: string; // word must carry this tag
  excludeTag?: string; // word must not carry this tag
  requires?: 'enEd'; // verb must have a regular past
  excludeIds?: string[]; // words that never fill this slot (absurd combinations: "the fish walked")
}
export interface Template {
  /** Word tiles. A VERB slot needs a SUBJ slot or a literal "I" (the speaker, a girl). */
  en: string[];
  he: string; // tokens; see Task 5 for slot syntax
  slots: Record<string, SlotSpec>;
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
  | 'sentence-pick'
  | 'balloon-hangman'
  | 'unscramble'
  | 'feed'
  | 'memory'
  | 'type-word'
  | 'parrot'
  | 'potion'
  | 'detective'
  | 'stones'
  | 'planner';
export interface Level {
  level: number;
  name: string;
  words: Word[];
  patterns: Pattern[];
  games: GameId[];
  /** Other levels whose words may appear in a round while this topic is in focus (natural fits only). */
  mixWith?: number[];
}
export interface Content {
  version: number;
  levels: Level[];
}
