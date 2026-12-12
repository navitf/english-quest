import { describe, expect, it } from 'vitest';
import { nextUnlock, ROOM_ITEMS } from './catalog';

describe('room catalog', () => {
  it('has 8 items 10 stars apart', () => {
    expect(ROOM_ITEMS).toHaveLength(8);
    expect(ROOM_ITEMS.map((i) => i.costStars)).toEqual([10, 20, 30, 40, 50, 60, 70, 80]);
  });

  it('nextUnlock', () => {
    expect(nextUnlock(0, [])).toBeNull();
    expect(nextUnlock(10, [])).toBe('rug');
    expect(nextUnlock(25, ['rug'])).toBe('lamp');
    expect(nextUnlock(1000, ROOM_ITEMS.map((i) => i.id))).toBeNull();
  });
});
