import { companionSrc } from '../screens/Welcome';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useChoice, useSpeakOnMount } from './use-choice';

export type FeedTask = Extract<Task, { game: 'feed' }>;
export type FeedProps = Omit<GameProps, 'task'> & { task: FeedTask };

const ITEM = 96;

/** "Feed the companion": hear "I want the red apple!", tap the floating item to feed it. */
export function Feed({ task, onResult, speak, onLookup, companionKind }: FeedProps) {
  useSpeakOnMount(speak, task.speak);
  const correct = task.items.findIndex((o) => o.correct);
  const { tap, cls, chosen } = useChoice({
    correct,
    onResult,
    speak,
    yes: task.yes,
    correctText: task.answerText,
  });

  const face = chosen === null ? 'hungry' : chosen === correct ? 'happy' : 'bleh';
  const itemClass = (i: number) => {
    if (chosen === correct && i === correct) return 'fed';
    if (chosen !== null && chosen !== correct && i === chosen) return 'bounced';
    return '';
  };

  return (
    <div class="game feed">
      <div class="game-prompt feed-prompt">
        <div class={`feed-companion ${face}`}>
          <img src={companionSrc(companionKind ?? 'cat')} alt="" draggable={false} />
          {/* The mouth sits in the bottom third of the companion's box, whatever the picture. */}
          <span class="feed-mouth-zone">
            <span class="feed-mouth" />
          </span>
        </div>
        <div class="feed-bubble">
          <button type="button" class="listen-again" aria-label="listen" onClick={() => speak(task.speak)}>
            <span aria-hidden="true">👂</span>
          </button>
        </div>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="feed-field">
        {task.items.map((o, i) => (
          <button
            key={i}
            type="button"
            class={`feed-item lane-${i} ${cls(i)} ${itemClass(i)}`.trim()}
            onClick={() => tap(i)}
          >
            <span class="feed-pic">
              <ImageCue cue={o.cue} size={ITEM} src={defaultSrc} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
