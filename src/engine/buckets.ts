import type { Content, Pattern, Word } from '../content/schema';
import type { Progress } from '../storage/progress-store';
import { spellingId } from './types';

export type Bucket = 'strong' | 'learning' | 'weak';

export function bucket(strength: number): Bucket {
  if (strength >= 0.7) return 'strong';
  if (strength < 0.4) return 'weak';
  return 'learning';
}

const empty = <T,>(): Record<Bucket, T[]> => ({ strong: [], learning: [], weak: [] });

export function bucketItems(
  p: Progress,
  content: Content,
): { words: Record<Bucket, Word[]>; patterns: Record<Bucket, Pattern[]>; spelling: Record<Bucket, Word[]> } {
  const out = { words: empty<Word>(), patterns: empty<Pattern>(), spelling: empty<Word>() };
  for (const level of content.levels) {
    for (const w of level.words) {
      const s = p.items[w.id];
      if (s?.seen) out.words[bucket(s.strength)].push(w);
      const sp = p.items[spellingId(w.id)];
      if (sp?.seen) out.spelling[bucket(sp.strength)].push(w);
    }
    for (const pat of level.patterns) {
      const s = p.items[pat.id];
      if (s?.seen) out.patterns[bucket(s.strength)].push(pat);
    }
  }
  return out;
}
