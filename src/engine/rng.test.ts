import { describe, it, expect } from 'vitest';
import { seeded, shuffle } from './rng';

describe('rng', () => {
  it('same seed gives same sequence in [0,1)', () => {
    const a = seeded(42), b = seeded(42);
    for (let i = 0; i < 10; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  it('shuffle keeps elements and does not mutate input', () => {
    const xs = [1, 2, 3, 4, 5, 6];
    const out = shuffle(xs, seeded(1));
    expect(xs).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(xs);
    expect(out).not.toBe(xs);
  });
});
