import type { Word } from '../content/schema';

/** Colour tints read as "the red apple"; never for people ("the red mom"), places ("the green park") or uncountables ("the blue rain"). */
export const tintable = (w: Word): boolean =>
  !w.tags?.includes('person') && !w.tags?.includes('place') && w.countable !== false;

/** Nouns the companion can be fed: food only. */
export const feedable = (w: Word): boolean => w.pos === 'noun' && w.tags?.includes('food') === true;
