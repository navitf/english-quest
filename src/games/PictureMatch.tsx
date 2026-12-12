import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useChoice, useSpeakOnMount } from './use-choice';

export type PictureMatchTask = Extract<Task, { game: 'picture-match' }>;
export type PictureMatchProps = Omit<GameProps, 'task'> & { task: PictureMatchTask };

const CARD = 180;

/** Hear/read an English word, tap the matching picture. */
export function PictureMatch({ task, onResult, speak, onLookup }: PictureMatchProps) {
  useSpeakOnMount(speak, task.speak);
  const { tap, cls } = useChoice({
    correct: task.answer,
    onResult,
    speak,
    yes: `Yes! ${task.word.en}`,
    correctText: task.word.en,
  });

  return (
    <div class="game picture-match">
      <div class="game-prompt">
        <span class="prompt-word">{task.word.en}</span>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class={`choices choices-${task.choices.length}`}>
        {task.choices.map((cue, i) => (
          <button key={i} type="button" class={`choice choice-card ${cls(i)}`} onClick={() => tap(i)}>
            <ImageCue cue={cue} size={CARD} src={defaultSrc} />
          </button>
        ))}
      </div>
    </div>
  );
}
