import { useEffect } from 'preact/hooks';
import type { AudioProvider } from '../audio/audio-provider';
import { roomItem } from '../room/catalog';
import { Button } from '../ui/Button';
import type { RewardInfo } from './round-finish';

interface Props {
  reward: RewardInfo;
  /** The (new) current level, shown in the level-up banner. */
  level: number;
  audio: AudioProvider;
  onPlayAgain: () => void;
  onHome: () => void;
}

export function Reward({ reward, level, audio, onPlayAgain, onHome }: Props) {
  useEffect(() => {
    void audio.speak('Great job!');
  }, []);
  const item = reward.unlockedNow ? roomItem(reward.unlockedNow) : undefined;

  return (
    <div class="reward">
      {reward.leveledUp && (
        <div class="reward-levelup" role="status">
          Level up! Level {level}
        </div>
      )}
      <div class="reward-stars">
        <span class="reward-star" aria-hidden="true">⭐</span> +{reward.starsEarned}
      </div>
      {item && (
        <div class="reward-item">
          <span class="reward-new">New!</span>
          <span class="reward-emoji" aria-hidden="true">{item.emoji}</span>
          <span class="reward-name">{item.name}</span>
        </div>
      )}
      <div class="reward-buttons">
        <Button variant="primary" class="reward-btn" onClick={onPlayAgain}>
          Play again
        </Button>
        <Button class="reward-btn" onClick={onHome}>
          My room
        </Button>
      </div>
    </div>
  );
}
