import { useRef, useState } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { Keyboard } from '../ui/Keyboard';
import { defaultSrc } from '../ui/image-src';
import { RESULT_DELAY_MS } from './feedback';
import { allRight, letterMarks, revealLetters } from './type-word';
import type { GameProps, Task } from './types';
import { useSpeakOnMount, useTimeouts } from './use-choice';

export type TypeWordTask = Extract<Task, { game: 'type-word' }>;
export type TypeWordProps = Omit<GameProps, 'task'> & { task: TypeWordTask };

/** How long the filled-in attempt stays before the right spelling replaces it. */
const SHOW_ATTEMPT_MS = 600;
const CUE = 120;
const ALL = new Set('abcdefghijklmnopqrstuvwxyz');

type Phase = 'typing' | 'correct' | 'wrong' | 'reveal';

/** "Spell the sound": hear the word, type it on the keyboard; each letter turns green or red. */
export function TypeWord({ task, onResult, speak, onLookup }: TypeWordProps) {
  const word = task.word.en;
  useSpeakOnMount(speak, word);
  const later = useTimeouts();
  // Typed and compared in lowercase; the reveal shows the word as written ("Monday").
  const answer = word.toLowerCase().split('');
  const [typed, setTyped] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>('typing');
  const done = useRef(false);

  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const onKey = (ch: string) => {
    if (phase !== 'typing' || typed.length >= answer.length) return;
    const next = [...typed, ch];
    setTyped(next);
    if (next.length < answer.length) return;
    if (allRight(next, word)) {
      setPhase('correct');
      speak(word);
      later(() => finish('correct'), RESULT_DELAY_MS);
    } else {
      setPhase('wrong');
      later(() => {
        setPhase('reveal');
        speak(word);
      }, SHOW_ATTEMPT_MS);
    }
  };
  const onBackspace = () => {
    if (phase === 'typing' && typed.length > 0) setTyped(typed.slice(0, -1));
  };

  const marks = letterMarks(typed, word);
  const slotClass = (i: number) => {
    if (i >= typed.length) return 'slot slot-empty';
    if (phase === 'correct') return 'slot slot-filled typed-right glow sparkle';
    return marks[i] === 'right' ? 'slot slot-filled typed-right' : 'slot slot-filled typed-wrong shake';
  };

  return (
    <div class="game type-word">
      <div class="game-prompt">
        {task.showPicture && <ImageCue cue={task.cue} size={CUE} src={defaultSrc} />}
        <button type="button" class="listen-again" aria-label="listen" onClick={() => speak(word)}>
          <span aria-hidden="true">👂</span>
        </button>
        <HintButton speak={() => speak(word)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="answer-row type-word-slots">
        {phase === 'reveal'
          ? revealLetters(word).map((ch, i) => (
              <span key={`r${i}`} class="slot slot-filled glow">
                {ch}
              </span>
            ))
          : answer.map((_, i) => (
              <span key={i} class={slotClass(i)}>
                {typed[i] ?? ''}
              </span>
            ))}
      </div>
      {phase === 'reveal' ? (
        <button type="button" class="btn btn-primary next" onClick={() => finish('wrong')}>
          Next
        </button>
      ) : (
        <Keyboard onKey={onKey} onBackspace={onBackspace} disabled={phase === 'typing' ? undefined : ALL} />
      )}
    </div>
  );
}
