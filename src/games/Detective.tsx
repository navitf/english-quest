import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useChoice, useSpeakOnMount } from './use-choice';

export type DetectiveTask = Extract<Task, { game: 'detective' }>;
export type DetectiveProps = Omit<GameProps, 'task'> & { task: DetectiveTask };

const SUSPECT = 120;

/** Detective: hear "The dog is sleeping.", find the one suspect that matches it. */
export function Detective({ task, onResult, speak, onLookup }: DetectiveProps) {
  useSpeakOnMount(speak, task.speak);
  const correct = task.suspects.findIndex((x) => x.correct);
  const { tap, cls, chosen } = useChoice({ correct, onResult, speak, yes: task.speak, correctText: task.speak });
  const found = chosen === correct;

  return (
    <div class="game detective">
      <div class="game-prompt">
        <span class={`magnifier${found ? ' sparkle' : ''}`} aria-hidden="true">
          🔍
        </span>
        {task.showText && <span class="prompt-sentence">{task.sentence.text}</span>}
        <button type="button" class="listen-again" aria-label="listen" onClick={() => speak(task.speak)}>
          <span aria-hidden="true">👂</span>
        </button>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="suspects">
        {task.suspects.map((x, i) => (
          <button key={i} type="button" class={`suspect ${cls(i)}`.trim()} onClick={() => tap(i)}>
            <ImageCue cue={x.cue} size={SUSPECT} src={defaultSrc} />
          </button>
        ))}
      </div>
    </div>
  );
}
