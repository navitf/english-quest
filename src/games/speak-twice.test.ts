import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { speakTwice } from './use-choice';

describe('speakTwice (mode-0 second reading)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('waits for the first reading to finish, then 600 ms, then reads again', async () => {
    let finish!: () => void;
    const calls: string[] = [];
    const speak = vi.fn((t: string) => {
      calls.push(t);
      return calls.length === 1 ? new Promise<void>((r) => (finish = r)) : Promise.resolve();
    });
    speakTwice(speak, 'On Monday I swim.', () => true);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(1); // still reading: never cut off
    finish();
    await vi.advanceTimersByTimeAsync(599);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toEqual(['On Monday I swim.', 'On Monday I swim.']);
  });

  it('no second reading when no longer wanted (answered or unmounted)', async () => {
    const speak = vi.fn(() => Promise.resolve());
    let alive = true;
    speakTwice(speak, 'x', () => alive);
    await vi.advanceTimersByTimeAsync(0);
    alive = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(speak).toHaveBeenCalledTimes(1);
  });
});
