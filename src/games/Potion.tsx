import { useRef, useState } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import type { GameProps, Task } from './types';
import { useSpeakOnMount, useTimeouts } from './use-choice';

export type PotionTask = Extract<Task, { game: 'potion' }>;
export type PotionProps = Omit<GameProps, 'task'> & { task: PotionTask };

/** The cauldron bubbles this long before a correct mix is reported. */
export const POTION_DELAY_MS = 1200;
const BOTTLE = 64;

type Phase = 'mix' | 'correct' | 'wrong';

/** Potion mixing: hear the sentence, pick one ingredient per shelf (slot), then the cauldron tells. */
export function Potion({ task, onResult, speak, onLookup }: PotionProps) {
  useSpeakOnMount(speak, task.speak);
  const later = useTimeouts();
  const [picks, setPicks] = useState<(number | null)[]>(() => task.shelves.map(() => null));
  const [phase, setPhase] = useState<Phase>('mix');
  const done = useRef(false);

  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const pick = (shelf: number, b: number) => {
    if (phase !== 'mix') return;
    const next = picks.map((p, i) => (i === shelf ? b : p));
    setPicks(next);
    if (next.some((p) => p === null)) return;
    const right = next.every((p, i) => task.shelves[i].bottles[p!].correct);
    speak(task.speak);
    if (right) {
      setPhase('correct');
      later(() => finish('correct'), POTION_DELAY_MS);
    } else setPhase('wrong');
  };

  const bottleClass = (shelf: number, b: number) => {
    const picked = picks[shelf] === b;
    const correct = task.shelves[shelf].bottles[b].correct;
    if (phase === 'correct') return picked ? 'bottle picked glow sparkle' : 'bottle';
    if (phase === 'wrong') {
      if (correct) return picked ? 'bottle picked' : 'bottle glow';
      return picked ? 'bottle picked dim' : 'bottle';
    }
    return picked ? 'bottle picked' : 'bottle';
  };

  return (
    <div class="game potion">
      <div class="game-prompt">
        <span class={`cauldron${phase === 'correct' ? ' bubbling' : phase === 'wrong' ? ' fizzle' : ''}`} aria-hidden="true">
          🫕
        </span>
        {task.showText && <span class="prompt-sentence">{task.sentence.text}</span>}
        <button type="button" class="listen-again" aria-label="listen" onClick={() => speak(task.speak)}>
          <span aria-hidden="true">👂</span>
        </button>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="potion-row">
        {task.parts.map((part, i) =>
          'label' in part ? (
            <span key={i} class="potion-label">
              {part.label}
            </span>
          ) : (
            <div key={i} class="shelf">
              {task.shelves[part.shelf].bottles.map((b, j) => (
                <button key={j} type="button" class={bottleClass(part.shelf, j)} onClick={() => pick(part.shelf, j)}>
                  <ImageCue cue={b.cue} size={BOTTLE} src={defaultSrc} />
                </button>
              ))}
            </div>
          ),
        )}
      </div>
      {phase === 'wrong' && (
        <button type="button" class="btn btn-primary next" onClick={() => finish('wrong')}>
          Next
        </button>
      )}
    </div>
  );
}
