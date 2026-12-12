import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { createLongPress } from './long-press';

describe('createLongPress', () => {
  let onTap: Mock<() => void>;
  let onLong: Mock<() => void>;
  const make = () => createLongPress({ holdMs: 600, onTap: () => onTap(), onLong: () => onLong() });

  beforeEach(() => {
    vi.useFakeTimers();
    onTap = vi.fn<() => void>();
    onLong = vi.fn<() => void>();
  });
  afterEach(() => vi.useRealTimers());

  it('down then up before 600ms -> onTap once, onLong never', () => {
    const lp = make();
    lp.down();
    vi.advanceTimersByTime(300);
    lp.up();
    vi.advanceTimersByTime(2000);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onLong).not.toHaveBeenCalled();
  });

  it('down held 600ms -> onLong once; subsequent up -> no onTap', () => {
    const lp = make();
    lp.down();
    vi.advanceTimersByTime(600);
    expect(onLong).toHaveBeenCalledTimes(1);
    lp.up();
    vi.advanceTimersByTime(2000);
    expect(onLong).toHaveBeenCalledTimes(1);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('cancel during hold -> neither fires', () => {
    const lp = make();
    lp.down();
    vi.advanceTimersByTime(400);
    lp.cancel();
    vi.advanceTimersByTime(2000);
    lp.up();
    expect(onTap).not.toHaveBeenCalled();
    expect(onLong).not.toHaveBeenCalled();
  });

  it('second quick tap -> onTap again, never onLong', () => {
    const lp = make();
    lp.down();
    vi.advanceTimersByTime(100);
    lp.up();
    lp.down();
    vi.advanceTimersByTime(100);
    lp.up();
    vi.advanceTimersByTime(2000);
    expect(onTap).toHaveBeenCalledTimes(2);
    expect(onLong).not.toHaveBeenCalled();
  });

  it('up without down does nothing', () => {
    const lp = make();
    lp.up();
    expect(onTap).not.toHaveBeenCalled();
  });
});
