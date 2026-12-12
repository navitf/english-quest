import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useChoice, useSpeakOnMount } from './use-choice';

export type PlannerTask = Extract<Task, { game: 'planner' }>;
export type PlannerProps = Omit<GameProps, 'task'> & { task: PlannerTask };

const DAY = 96;
const VERB = 140;
const ON_CARD = 44;

/** Day planner: hear "On Tuesday I swim.", tap the day card the swimming picture belongs on. */
export function Planner({ task, onResult, speak, onLookup }: PlannerProps) {
  useSpeakOnMount(speak, task.speak);
  const correct = task.days.findIndex((d) => d.correct);
  const { tap, cls, chosen } = useChoice({ correct, onResult, speak, yes: task.speak, correctText: task.speak });
  const placed = chosen === correct;

  return (
    <div class="game planner">
      <div class="game-prompt">
        {task.showText && <span class="prompt-sentence">{task.sentence.text}</span>}
        <button type="button" class="listen-again" aria-label="listen" onClick={() => speak(task.speak)}>
          <span aria-hidden="true">👂</span>
        </button>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="planner-week">
        {task.days.map((d, i) => (
          <button key={d.wordId} type="button" class={`planner-day ${cls(i)}`.trim()} onClick={() => tap(i)}>
            <ImageCue cue={d.cue} size={DAY} src={defaultSrc} />
            {placed && i === correct && (
              <span class="planner-on-card">
                <ImageCue cue={task.cue} size={ON_CARD} src={defaultSrc} />
              </span>
            )}
          </button>
        ))}
      </div>
      <div class={`planner-verb${placed ? ' jumped' : ''}`}>
        <ImageCue cue={task.cue} size={VERB} src={defaultSrc} />
      </div>
    </div>
  );
}
