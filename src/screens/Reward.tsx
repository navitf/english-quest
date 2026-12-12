import { useEffect } from 'preact/hooks';
import type { AudioProvider } from '../audio/audio-provider';
import { LineArt } from '../coloring/LineArt';
import { pageSrc, prize } from '../room/catalog';
import { Button } from '../ui/Button';
import type { RewardInfo } from './round-finish';

interface Props {
  reward: RewardInfo;
  /** Name of the topic now in focus after the round, shown in the topic-complete banner. */
  nextTopic: string;
  audio: AudioProvider;
  onPlayAgain: () => void;
  onHome: () => void;
}

export function Reward({ reward, nextTopic, audio, onPlayAgain, onHome }: Props) {
  useEffect(() => {
    void audio.speak('Great job!');
  }, []);
  const won = reward.unlockedNow ? prize(reward.unlockedNow) : undefined;

  return (
    <div class="reward">
      {reward.leveledUp && (
        <div class="reward-levelup" role="status">
          Topic complete! Next: {nextTopic}
        </div>
      )}
      <div class="reward-stars">
        <span class="reward-star" aria-hidden="true">⭐</span> +{reward.starsEarned}
      </div>
      {won?.kind === 'item' && (
        <div class="reward-item">
          <span class="reward-new">New!</span>
          <span class="reward-emoji" aria-hidden="true">{won.emoji}</span>
          <span class="reward-name">{won.name}</span>
        </div>
      )}
      {won?.kind === 'page' && (
        <div class="reward-item">
          <span class="reward-new">New colouring page!</span>
          <LineArt src={pageSrc(won)} fills={{}} fallback={pageSrc(won)} class="reward-page" />
          <span class="reward-name">{won.name}</span>
        </div>
      )}
      {won?.kind === 'costume' && (
        <div class="reward-item">
          <span class="reward-new">New costume!</span>
          <span class="reward-emoji" aria-hidden="true">{won.emoji}</span>
          <span class="reward-name">{won.name}</span>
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
