import { describe, it, expect } from 'vitest';
import rawContent from '../content/content.json';
import type { Content } from '../content/schema';
import { defaultProgress } from '../storage/progress-store';
import { bucket, bucketItems } from './buckets';
import { newItem } from './srs';

const content = rawContent as unknown as Content;

describe('buckets', () => {
  it('0.7 is strong, 0.69 learning, 0.39 weak', () => {
    expect(bucket(0.7)).toBe('strong');
    expect(bucket(0.69)).toBe('learning');
    expect(bucket(0.4)).toBe('learning');
    expect(bucket(0.39)).toBe('weak');
  });

  it('unseen items are excluded', () => {
    const p = { ...defaultProgress(1), items: { cat: { ...newItem('cat', 'word'), seen: false, strength: 0.9 } } };
    const b = bucketItems(p, content);
    expect(b.words.strong).toEqual([]);
  });

  it('spelling bucket lists words, not spell: ids', () => {
    const p = {
      ...defaultProgress(1),
      items: { 'spell:cat': { ...newItem('spell:cat', 'spelling'), seen: true, strength: 0.2 } },
    };
    const b = bucketItems(p, content);
    expect(b.spelling.weak.map((w) => w.id)).toEqual(['cat']);
    expect(b.spelling.weak[0].en).toBe('cat');
  });
});
