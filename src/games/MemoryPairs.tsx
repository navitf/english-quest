import { useRef, useState } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import { RESULT_DELAY_MS } from './feedback';
import { flip, hide, isSolved, maxMismatches, mismatches, newBoard, type MemoryState } from './memory';
import type { GameProps, Task } from './types';
import { useSpeakOnMount, useTimeouts } from './use-choice';

export type MemoryTask = Extract<Task, { game: 'memory' }>;
export type MemoryProps = Omit<GameProps, 'task'> & { task: MemoryTask };

/** How long a mismatched pair stays face up. */
export const MISMATCH_MS = 700;
const PIC = 110;

/** Memory pairs: flip two cards at a time to match each picture with its English word. */
export function Memory({ task, onResult, speak, onLookup }: MemoryProps) {
  useSpeakOnMount(speak, task.speak);
  const later = useTimeouts();
  const [s, setS] = useState<MemoryState>(() => newBoard(task.cards.map((k) => k.wordId)));
  const done = useRef(false);

  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const tap = (i: number) => {
    if (done.current) return;
    const next = flip(s, i);
    if (next === s) return;
    setS(next);
    if (next.matched.length > s.matched.length) {
      speak(task.cards[i].en);
      if (isSolved(next)) {
        const r = mismatches(next) <= maxMismatches(task.cards.length / 2) ? 'correct' : 'wrong';
        later(() => finish(r), RESULT_DELAY_MS);
      }
    } else if (next.up.length === 2) {
      later(() => setS((cur) => hide(cur)), MISMATCH_MS);
    }
  };

  const solved = isSolved(s);
  return (
    <div class="game memory">
      <div class="game-prompt">
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class={`memory-board cards-${task.cards.length}`}>
        {task.cards.map((k, i) => {
          const matched = s.matched.includes(i);
          const open = matched || s.up.includes(i);
          const state = matched ? (solved ? ' matched glow sparkle' : ' matched glow') : open ? ' open' : '';
          return (
            <button
              key={i}
              type="button"
              class={`memory-card${state}`}
              aria-label={open ? undefined : 'card'}
              onClick={() => tap(i)}
            >
              {open &&
                (k.face === 'picture' ? (
                  <span class="memory-pic">
                    <ImageCue cue={k.cue} size={PIC} src={defaultSrc} />
                  </span>
                ) : (
                  <span class="memory-word">{k.en}</span>
                ))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
