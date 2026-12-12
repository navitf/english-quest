import type { Sentence } from './sentences';
import { pictureKey, samePicture } from './word-rules';

/** Thrown by the stones builder when no 3-sentence story of seen words exists (gamesFor prevents it). */
export class NoStoryError extends Error {
  constructor(patternId: string) {
    super(`No story of seen words for: ${patternId}`);
    this.name = 'NoStoryError';
  }
}

const at = (s: Sentence, name: string): string | undefined => {
  const i = s.slots.indexOf(name);
  return i < 0 ? undefined : s.wordIds[i];
};
const verbOf = (s: Sentence) => at(s, 'VERB') ?? '';
const scene = (s: Sentence) => `${verbOf(s)}|${at(s, 'PLACE') ?? ''}`;
/** Same template and subject: one story. */
export const storyGroup = (s: Sentence) => `${s.templateIndex}|${at(s, 'SUBJ') ?? ''}`;

/** Two story sentences can share a story: different pictures, and never two confusable verbs. */
export const compatible = (a: Sentence, b: Sentence): boolean =>
  scene(a) !== scene(b) && !(verbOf(a) !== verbOf(b) && samePicture(verbOf(a), verbOf(b)));

/**
 * A 3-sentence story with `seed` from `mates` (its group, in preference order): three different
 * verbs first, else verbs may repeat in other places. Null when none exists.
 */
export function storyFrom(seed: Sentence, mates: Sentence[]): Sentence[] | null {
  const pool = mates.filter((s) => s !== seed && storyGroup(s) === storyGroup(seed) && compatible(seed, s));
  for (const distinctVerbs of [true, false]) {
    for (let i = 0; i < pool.length; i++) {
      const x = pool[i];
      if (distinctVerbs && verbOf(x) === verbOf(seed)) continue;
      for (let j = i + 1; j < pool.length; j++) {
        const y = pool[j];
        if (distinctVerbs && (verbOf(y) === verbOf(seed) || verbOf(y) === verbOf(x))) continue;
        if (compatible(x, y)) return [seed, x, y];
      }
    }
  }
  return null;
}

/**
 * Whether some subject has a 3-sentence story among `sentences`: per confusable set one verb, any
 * number of places for it, so a group's longest story is the sum over sets of the best verb's places.
 */
export function hasStory(sentences: Sentence[]): boolean {
  const groups = new Map<string, Map<string, Map<string, Set<string>>>>(); // group → set → verb → places
  for (const s of sentences) {
    const g = groups.get(storyGroup(s)) ?? new Map();
    groups.set(storyGroup(s), g);
    const set = g.get(pictureKey(verbOf(s))) ?? new Map();
    g.set(pictureKey(verbOf(s)), set);
    const places = set.get(verbOf(s)) ?? new Set();
    set.set(verbOf(s), places);
    places.add(scene(s));
  }
  for (const g of groups.values()) {
    let n = 0;
    for (const set of g.values()) n += Math.max(...[...set.values()].map((p) => p.size));
    if (n >= 3) return true;
  }
  return false;
}
