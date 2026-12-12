import { describe, expect, it } from 'vitest';
import { isComplete, newSequence, nextExpected, tap } from './sequence';

describe('sequence (Simon the parrot)', () => {
  it('expects the ids in order and counts right taps', () => {
    let s = newSequence(['cat', 'dog', 'cow']);
    expect(nextExpected(s)).toBe('cat');
    s = tap(s, 'cat');
    expect(s.done).toBe(1);
    expect(nextExpected(s)).toBe('dog');
    s = tap(s, 'dog');
    s = tap(s, 'cow');
    expect(isComplete(s)).toBe(true);
    expect(nextExpected(s)).toBeNull();
    expect(s.misses).toBe(0);
  });
  it('a wrong tap counts a miss and keeps the progress', () => {
    let s = tap(newSequence(['cat', 'dog']), 'cat');
    s = tap(s, 'cow');
    expect(s.misses).toBe(1);
    expect(s.done).toBe(1);
    expect(nextExpected(s)).toBe('dog');
  });
  it('tapping an already-placed picture is a no-op, and so is any tap once complete', () => {
    let s = tap(newSequence(['cat', 'dog']), 'cat');
    expect(tap(s, 'cat')).toBe(s);
    s = tap(s, 'dog');
    expect(tap(s, 'cow')).toBe(s);
  });
  it('a word is expected only at its place: tapping a later one early is a miss', () => {
    const s = tap(newSequence(['cat', 'dog', 'cow']), 'cow');
    expect(s.misses).toBe(1);
    expect(s.done).toBe(0);
  });
  it('position(id) gives the 1-based badge number of a placed picture', async () => {
    const { position } = await import('./sequence');
    const s = tap(tap(newSequence(['cat', 'dog', 'cow']), 'cat'), 'dog');
    expect(position(s, 'cat')).toBe(1);
    expect(position(s, 'dog')).toBe(2);
    expect(position(s, 'cow')).toBeNull();
  });
});
