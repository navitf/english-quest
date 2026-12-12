import { useRef, useState } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import { RESULT_DELAY_MS } from './feedback';
import { isCorrect, isFull, placeTile, rightAt as rightIn, unplaceTile, type Slots } from './tile-order';
import type { GameProps, Task } from './types';
import { useSpeakOnMount, useTimeouts } from './use-choice';

export type BuildSentenceTask = Extract<Task, { game: 'build-sentence' }>;
export type BuildSentenceProps = Omit<GameProps, 'task'> & { task: BuildSentenceTask };

/** How long the wrong tiles shake before the right order replaces them. */
const SHAKE_MS = 600;
const CUE = 180;

type Phase = 'build' | 'correct' | 'wrong' | 'reveal';

/** Tap shuffled word tiles into order to build the pictured sentence. */
export function BuildSentence({ task, onResult, speak, onLookup }: BuildSentenceProps) {
  useSpeakOnMount(speak, task.speak);
  const later = useTimeouts();
  const answer = task.sentence.en;
  // slots[i] = index into task.tiles, or null when empty.
  const [slots, setSlots] = useState<Slots>(() => answer.map(() => null));
  const [phase, setPhase] = useState<Phase>('build');
  const done = useRef(false);

  const placed = new Set(slots.filter((s): s is number => s !== null));
  const full = isFull(slots);
  const text = (slot: number | null) => (slot === null ? '' : task.tiles[slot]);
  const rightAt = (i: number) => rightIn(slots, answer, task.tiles, i);

  const place = (tile: number) => {
    if (phase === 'build') setSlots(placeTile(slots, tile));
  };
  const unplace = (i: number) => {
    if (phase === 'build') setSlots(unplaceTile(slots, i));
  };
  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const check = () => {
    if (phase !== 'build' || !full) return;
    if (isCorrect(slots, answer, task.tiles)) {
      setPhase('correct');
      speak(task.speak);
      later(() => finish('correct'), RESULT_DELAY_MS);
    } else {
      setPhase('wrong');
      later(() => {
        setPhase('reveal');
        speak(task.speak);
      }, SHAKE_MS);
    }
  };

  const slotClass = (i: number) => {
    if (slots[i] === null) return 'slot slot-empty';
    if (phase === 'correct') return 'slot slot-filled glow sparkle';
    if (phase === 'wrong' && !rightAt(i)) return 'slot slot-filled shake';
    return 'slot slot-filled';
  };

  return (
    <div class={answer.length >= 7 ? 'game build-sentence long' : 'game build-sentence'}>
      <div class="game-prompt">
        <ImageCue cue={task.sentence.cue} size={CUE} src={defaultSrc} />
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="answer-row">
        {phase === 'reveal'
          ? answer.map((w, i) => (
              <span key={`r${i}`} class="slot slot-filled glow">
                {w}
              </span>
            ))
          : slots.map((s, i) => (
              <button key={i} type="button" class={slotClass(i)} disabled={s === null} onClick={() => unplace(i)}>
                {text(s)}
              </button>
            ))}
      </div>
      <div class="tray">
        {task.tiles.map((w, i) =>
          placed.has(i) ? null : (
            <button key={i} type="button" class="tile tile-tray" onClick={() => place(i)}>
              {w}
            </button>
          ),
        )}
      </div>
      {phase === 'reveal' ? (
        <button type="button" class="btn btn-primary next" onClick={() => finish('wrong')}>
          Next
        </button>
      ) : (
        <button type="button" class="btn btn-primary check" disabled={!full || phase !== 'build'} onClick={check}>
          Check
        </button>
      )}
    </div>
  );
}
