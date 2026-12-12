import type { ItemKind, ItemState, Mode, Result } from './types';

export const INTERVALS_MS = [10 * 60e3, 86400e3, 3 * 86400e3, 7 * 86400e3, 21 * 86400e3];

export function newItem(id: string, kind: ItemKind): ItemState {
  return { id, kind, strength: 0.2, due: 0, streak: 0, correctRun: 0, mode: 0, seen: false, notBeforeRound: 0 };
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));

export function applyResult(s: ItemState, r: Result, now: number, round: number): ItemState {
  const n: ItemState = { ...s, seen: true };
  switch (r) {
    case 'correct':
      n.strength = clamp(s.strength + (1 - s.strength) * 0.35);
      n.streak = s.streak + 1;
      n.correctRun = s.correctRun + 1;
      n.due = now + INTERVALS_MS[Math.min(n.streak - 1, 4)];
      if (n.correctRun >= 2) {
        n.mode = Math.min(2, s.mode + 1) as Mode;
        n.correctRun = 0;
      }
      break;
    case 'wrong':
      n.strength = clamp(s.strength * 0.6);
      n.streak = 0;
      n.correctRun = 0;
      n.mode = Math.max(0, s.mode - 1) as Mode;
      n.due = now;
      break;
    case 'hint':
      n.strength = clamp(s.strength * 0.85);
      n.due = now;
      n.notBeforeRound = round + 1;
      break;
    case 'introduced':
      n.strength = clamp(s.strength);
      n.due = now;
      break;
  }
  return n;
}
