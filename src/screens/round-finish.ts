import type { Content } from '../content/schema';
import { isLevelComplete } from '../engine/unlock';
import { defaultPosition, isPlaceable, nextUnlock } from '../room/catalog';
import { addPlayTime, todayKey } from '../storage/play-log';
import type { Progress } from '../storage/progress-store';

export interface RewardInfo {
  starsEarned: number;
  unlockedNow: string | null;
  leveledUp: boolean;
}

/** Applies end-of-round bookkeeping: round counter, stars, room unlock, level up, play time. Pure. */
export function finishRound(
  p: Progress,
  content: Content,
  correct: number,
  playedMs: number,
  today: Date,
): { progress: Progress; reward: RewardInfo } {
  const maxLevel = Math.max(1, ...content.levels.map((l) => l.level));
  const starsEarned = correct;
  const stars = p.stars + starsEarned;
  const unlockedNow = nextUnlock(stars, p.unlocked)?.id ?? null;
  const leveledUp = isLevelComplete(p, content, p.currentLevel) && p.currentLevel < maxLevel;
  let next: Progress = {
    ...p,
    round: p.round + 1,
    stars,
    unlocked: unlockedNow ? [...p.unlocked, unlockedNow] : p.unlocked,
    room:
      unlockedNow && isPlaceable(unlockedNow) && !p.room[unlockedNow]
        ? { ...p.room, [unlockedNow]: defaultPosition(unlockedNow) }
        : p.room,
    currentLevel: leveledUp ? p.currentLevel + 1 : p.currentLevel,
  };
  next = addPlayTime(next, todayKey(today), Math.max(0, playedMs));
  return { progress: next, reward: { starsEarned, unlockedNow, leveledUp } };
}
