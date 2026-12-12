import type { Word } from '../content/schema';

/** Colour tints read as "the red apple"; never for people ("the red mom"), places ("the green park") or uncountables ("the blue rain"). */
export const tintable = (w: Word): boolean =>
  !w.tags?.includes('person') && !w.tags?.includes('place') && w.countable !== false;

/** Nouns the companion can be fed: food only. */
export const feedable = (w: Word): boolean => w.pos === 'noun' && w.tags?.includes('food') === true;

/**
 * Verbs whose pictures are too alike to tell apart at badge size (by word id). Games that must
 * show different pictures treat each set as one picture.
 */
export const CONFUSABLE: string[][] = [
  ['laugh', 'smile'],
  ['talk', 'sing'],
];

/** Whether words `a` and `b` (ids) show the same picture for a child: equal, or in one CONFUSABLE set. */
export const samePicture = (a: string, b: string): boolean => a === b || CONFUSABLE.some((g) => g.includes(a) && g.includes(b));

/** One representative id per CONFUSABLE set (the id itself otherwise). */
export const pictureKey = (id: string): string => CONFUSABLE.find((g) => g.includes(id))?.[0] ?? id;
