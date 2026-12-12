export interface Cue {
  image: string;
  tint?: string;
  count?: 1 | 2 | 3;
  /** Up to two small pictures (emoji/image ids) drawn at the bottom-right of the main picture. */
  badges?: string[];
}

export type ItemKind = 'word' | 'pattern' | 'spelling';
export type Mode = 0 | 1 | 2; // A, B, C
export type Result = 'correct' | 'wrong' | 'hint' | 'introduced';
export interface ItemState {
  id: string;
  kind: ItemKind;
  strength: number;
  due: number;
  streak: number;
  correctRun: number;
  mode: Mode;
  seen: boolean;
  notBeforeRound: number;
}
export const spellingId = (wordId: string) => `spell:${wordId}`;
