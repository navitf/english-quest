import { useRef, useState } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import { RESULT_DELAY_MS } from './feedback';
import { isCorrect, isFull, placeTile, rightAt, unplaceTile, type Slots } from './tile-order';
import type { GameProps, Task } from './types';
import { useSpeakOnMount, useTimeouts } from './use-choice';

export type UnscrambleTask = Extract<Task, { game: 'unscramble' }>;
export type UnscrambleProps = Omit<GameProps, 'task'> & { task: UnscrambleTask };

/** How long the wrong letters shake before the right spelling replaces them. */
const SHAKE_MS = 600;
const CUE = 180;

type Phase = 'build' | 'correct' | 'wrong' | 'reveal';

/** "Letters in a bag": tap the pictured word's jumbled letters into order. Checks itself when full. */
export function Unscramble({ task, onResult, speak, onLookup }: UnscrambleProps) {
  const word = task.word.en;
  useSpeakOnMount(speak, word);
  const later = useTimeouts();
  // Spelled in lowercase, like the letters in the bag ("Monday" → m-o-n-d-a-y).
  const answer = word.toLowerCase().split('');
  const [slots, setSlots] = useState<Slots>(() => answer.map(() => null));
  const [phase, setPhase] = useState<Phase>('build');
  const done = useRef(false);

  const placed = new Set(slots.filter((s): s is number => s !== null));

  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const check = (full: Slots) => {
    if (isCorrect(full, answer, task.letters)) {
      setPhase('correct');
      speak(word);
      later(() => finish('correct'), RESULT_DELAY_MS);
    } else {
      setPhase('wrong');
      later(() => {
        setPhase('reveal');
        speak(word);
      }, SHAKE_MS);
    }
  };

  const place = (tile: number) => {
    if (phase !== 'build') return;
    const next = placeTile(slots, tile);
    if (next === slots) return;
    setSlots(next);
    if (isFull(next)) check(next);
  };
  const unplace = (i: number) => {
    if (phase === 'build') setSlots(unplaceTile(slots, i));
  };

  const slotClass = (i: number) => {
    if (slots[i] === null) return 'slot slot-empty';
    if (phase === 'correct') return 'slot slot-filled glow sparkle';
    if (phase === 'wrong' && !rightAt(slots, answer, task.letters, i)) return 'slot slot-filled shake';
    return 'slot slot-filled';
  };

  return (
    <div class="game unscramble">
      <div class="game-prompt">
        <ImageCue cue={task.cue} size={CUE} src={defaultSrc} />
        <HintButton speak={() => speak(word)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="answer-row unscramble-slots">
        {phase === 'reveal'
          ? answer.map((ch, i) => (
              <span key={`r${i}`} class="slot slot-filled glow">
                {ch}
              </span>
            ))
          : slots.map((s, i) => (
              <button key={i} type="button" class={slotClass(i)} disabled={s === null || phase !== 'build'} onClick={() => unplace(i)}>
                {s === null ? '' : task.letters[s]}
              </button>
            ))}
      </div>
      <div class="bag">
        {task.letters.map((ch, i) =>
          placed.has(i) ? null : (
            <button key={i} type="button" class="tile bag-tile" onClick={() => place(i)}>
              {ch}
            </button>
          ),
        )}
      </div>
      {phase === 'reveal' && (
        <button type="button" class="btn btn-primary next" onClick={() => finish('wrong')}>
          Next
        </button>
      )}
    </div>
  );
}
