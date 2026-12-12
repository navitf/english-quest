import { describe, it, expect } from 'vitest';
import { INTERVALS_MS, newItem, applyResult } from './srs';
import type { ItemState } from './types';

const now = 1_000_000;
const base = (o: Partial<ItemState> = {}): ItemState => ({ ...newItem('a', 'word'), ...o });

describe('srs', () => {
  it('newItem defaults', () => {
    expect(newItem('a', 'word')).toEqual({ id: 'a', kind: 'word', strength: 0.2, due: 0, streak: 0, correctRun: 0, mode: 0, seen: false, notBeforeRound: 0 });
  });
  it('correct raises strength by 35% of the gap', () => {
    const s = applyResult(base(), 'correct', now, 1);
    expect(s.strength).toBeCloseTo(0.48);
    expect(s.streak).toBe(1);
    expect(s.due).toBe(now + INTERVALS_MS[0]);
    expect(s.seen).toBe(true);
  });
  it('fifth and later correct uses the 3-week interval', () => {
    expect(applyResult(base({ streak: 4 }), 'correct', now, 1).due).toBe(now + INTERVALS_MS[4]);
    expect(applyResult(base({ streak: 8 }), 'correct', now, 1).due).toBe(now + INTERVALS_MS[4]);
  });
  it('wrong multiplies by 0.6, due now, mode drops, correctRun resets', () => {
    const s = applyResult(base({ strength: 0.5, mode: 1, streak: 3, correctRun: 1 }), 'wrong', now, 1);
    expect(s.strength).toBeCloseTo(0.3);
    expect(s.due).toBe(now);
    expect(s.mode).toBe(0);
    expect(s.streak).toBe(0);
    expect(s.correctRun).toBe(0);
    expect(applyResult(base({ mode: 0 }), 'wrong', now, 1).mode).toBe(0);
  });
  it('hint multiplies by 0.85 and defers to next round', () => {
    const s = applyResult(base({ strength: 0.5, mode: 1 }), 'hint', now, 3);
    expect(s.strength).toBeCloseTo(0.425);
    expect(s.notBeforeRound).toBe(4);
    expect(s.due).toBe(now);
    expect(s.mode).toBe(1);
  });
  it('two consecutive corrects raise mode by one, capped at 2', () => {
    let s = applyResult(base(), 'correct', now, 1);
    expect(s.mode).toBe(0);
    s = applyResult(s, 'correct', now, 1);
    expect(s.mode).toBe(1);
    expect(s.correctRun).toBe(0);
    s = applyResult(applyResult(s, 'correct', now, 1), 'correct', now, 1);
    expect(s.mode).toBe(2);
    s = applyResult(applyResult(s, 'correct', now, 1), 'correct', now, 1);
    expect(s.mode).toBe(2);
  });
  it('introduced marks seen, strength unchanged, due now', () => {
    const s = applyResult(base({ due: 5 }), 'introduced', now, 1);
    expect(s.seen).toBe(true);
    expect(s.strength).toBe(0.2);
    expect(s.due).toBe(now);
  });
  it('does not mutate the input', () => {
    const s = base();
    applyResult(s, 'correct', now, 1);
    expect(s).toEqual(base());
  });
  it('strength stays within [0,1]', () => {
    let s = base({ strength: 1 });
    for (let i = 0; i < 5; i++) s = applyResult(s, 'correct', now, 1);
    expect(s.strength).toBeLessThanOrEqual(1);
    s = base({ strength: 0 });
    for (const r of ['wrong', 'hint', 'wrong'] as const) s = applyResult(s, r, now, 1);
    expect(s.strength).toBeGreaterThanOrEqual(0);
  });
});
