import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useChoice, useSpeakOnMount } from './use-choice';

export type HearAndTapTask = Extract<Task, { game: 'hear-and-tap' }>;
export type HearAndTapProps = Omit<GameProps, 'task'> & { task: HearAndTapTask };

/** Six fixed slots (left/center/right × top/bottom), as percent of the scene. */
const SLOTS: { left: number; top: number }[] = [
  { left: 18, top: 28 },
  { left: 50, top: 70 },
  { left: 82, top: 30 },
  { left: 22, top: 72 },
  { left: 50, top: 26 },
  { left: 80, top: 72 },
];

/** Hear a sentence, tap the object in the garden scene it describes. */
export function HearAndTap({ task, onResult, speak, onLookup }: HearAndTapProps) {
  useSpeakOnMount(speak, task.speak);
  const { tap, cls } = useChoice({
    correct: task.objects.findIndex((o) => o.correct),
    onResult,
    speak,
    yes: 'Yes!',
    correctText: task.speak,
  });

  return (
    <div class="game hear-and-tap">
      <div class="game-prompt">
        <span class="prompt-sentence">{task.sentence}</span>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="scene">
        {task.objects.map((o, i) => {
          const slot = SLOTS[i % SLOTS.length];
          return (
            <button
              key={i}
              type="button"
              class={`scene-obj ${cls(i)}`}
              style={{ left: `${slot.left}%`, top: `${slot.top}%` }}
              onClick={() => tap(i)}
            >
              <ImageCue cue={o.cue} size={150} src={defaultSrc} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
