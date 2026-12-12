import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useChoice, useSpeakOnMount } from './use-choice';

export type WordMatchTask = Extract<Task, { game: 'word-match' }>;
export type WordMatchProps = Omit<GameProps, 'task'> & { task: WordMatchTask };

/** See a picture (modes 0–1) or only hear the word (mode 2), tap the matching English word. */
export function WordMatch({ task, onResult, speak, onLookup }: WordMatchProps) {
  // Ruling: always speak on mount — in mode 2 the audio is the only cue.
  useSpeakOnMount(speak, task.speak);
  const answer = task.choices[task.answer];
  const { tap, cls } = useChoice({
    correct: task.answer,
    onResult,
    speak,
    yes: `Yes! ${task.word.en}`,
    correctText: answer,
  });

  return (
    <div class="game word-match">
      <div class="game-prompt">
        {task.showPicture ? (
          <ImageCue cue={task.cue} size={220} src={defaultSrc} />
        ) : (
          <span class="prompt-listen">
            <span aria-hidden="true">👂</span> Listen
          </span>
        )}
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class={`choices choices-${task.choices.length}`}>
        {task.choices.map((w, i) => (
          <button key={i} type="button" class={`choice choice-word ${cls(i)}`} onClick={() => tap(i)}>
            {w}
          </button>
        ))}
      </div>
    </div>
  );
}
