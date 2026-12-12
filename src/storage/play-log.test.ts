import { describe, expect, it } from 'vitest';
import { defaultProgress } from './progress-store';
import { addPlayTime, lastNDays } from './play-log';

describe('play log', () => {
  it('addPlayTime adds purely', () => {
    const p = defaultProgress(1);
    const a = addPlayTime(p, '2026-12-12', 60000);
    const b = addPlayTime(a, '2026-12-12', 30000);
    expect(p.playLog).toEqual({});
    expect(b.playLog['2026-12-12']).toBe(90000);
  });

  it('lastNDays returns 14 entries, zeros for missing days, oldest first', () => {
    let p = defaultProgress(1);
    p = addPlayTime(p, '2026-12-12', 5 * 60000);
    p = addPlayTime(p, '2026-12-01', 120000);
    const r = lastNDays(p, new Date(2026, 11, 12, 15, 0), 14);
    expect(r).toHaveLength(14);
    expect(r[0].day).toBe('2026-11-29');
    expect(r[13]).toEqual({ day: '2026-12-12', minutes: 5 });
    expect(r.find((e) => e.day === '2026-12-01')?.minutes).toBe(2);
    expect(r.find((e) => e.day === '2026-12-05')?.minutes).toBe(0);
  });
});
