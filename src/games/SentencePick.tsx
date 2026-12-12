import { useEffect, useRef } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useChoice, useSpeakOnMount, useTimeouts } from './use-choice';

export type SentencePickTask = Extract<Task, { game: 'sentence-pick' }>;
export type SentencePickProps = Omit<GameProps, 'task'> & { task: SentencePickTask };

const CUE = 180;
const CUE_BIG = 240;
/** Mode 0 reads the sentence a second time after this delay (unless already answered). */
const AGAIN_MS = 2000;

/** "Listen and pick": hear a sentence (never shown), tap the matching written sentence. */
export function SentencePick({ task, onResult, speak, onLookup }: SentencePickProps) {
  useSpeakOnMount(speak, task.speak);
  const later = useTimeouts();
  const answered = useRef(false);
  const say = useRef(speak);
  say.current = speak;
  const first = task.mode === 0;

  useEffect(() => {
    if (first) later(() => !answered.current && say.current(task.speak), AGAIN_MS);
  }, []);

  const { tap, cls } = useChoice({
    correct: task.answer,
    onResult,
    speak,
    yes: task.speak,
    correctText: task.speak,
  });
  const choose = (i: number) => {
    answered.current = true;
    tap(i);
  };

  return (
    <div class={first ? 'game sentence-pick first' : 'game sentence-pick'}>
      <div class="game-prompt">
        <ImageCue cue={task.sentence.cue} size={first ? CUE_BIG : CUE} src={defaultSrc} />
        <button type="button" class="listen-again" aria-label="listen" onClick={() => speak(task.speak)}>
          <span aria-hidden="true">👂</span>
        </button>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="sentence-choices">
        {task.choices.map((text, i) => (
          <button key={i} type="button" class={`choice choice-sentence ${cls(i)}`} onClick={() => choose(i)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
