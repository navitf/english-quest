import { useRef, useState } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { Keyboard } from '../ui/Keyboard';
import { defaultSrc } from '../ui/image-src';
import { RESULT_DELAY_MS } from './feedback';
import { guess, masked, status, type HangmanState } from './hangman';
import type { GameProps, Task } from './types';
import { useTimeouts } from './use-choice';

export type BalloonHangmanTask = Extract<Task, { game: 'balloon-hangman' }>;
export type BalloonHangmanProps = Omit<GameProps, 'task'> & { task: BalloonHangmanTask };

const BASE_R = 70;
const CUE = 140;
const ALL = new Set('abcdefghijklmnopqrstuvwxyz');

/** Balloon radius after `misses`: shrinks 1/6 of 5/6 per miss, so it never vanishes. */
export function balloonRadius(misses: number, maxMisses: number, base = BASE_R): number {
  return base * (1 - (Math.min(misses, maxMisses) / maxMisses) * (5 / 6));
}

/** Spell the pictured word letter by letter; each miss shrinks the balloon. */
export function BalloonHangman({ task, onResult, speak, onLookup }: BalloonHangmanProps) {
  const later = useTimeouts();
  const [s, setS] = useState<HangmanState>(() => ({
    word: task.word.en.toLowerCase(),
    guessed: new Set(),
    misses: 0,
    maxMisses: task.maxMisses,
  }));
  const done = useRef(false);
  const st = status(s);

  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const onKey = (ch: string) => {
    if (st !== 'playing') return;
    const next = guess(s, ch);
    if (next === s) return;
    setS(next);
    const ns = status(next);
    if (ns === 'won') {
      speak(task.word.en);
      later(() => finish('correct'), RESULT_DELAY_MS);
    } else if (ns === 'lost') {
      speak(task.word.en);
    }
  };

  const shown = st === 'lost' ? [...s.word] : masked(s);
  const letterClass = st === 'won' ? 'letter glow sparkle' : st === 'lost' ? 'letter glow' : 'letter';
  const r = balloonRadius(s.misses, s.maxMisses);

  return (
    <div class="game balloon-hangman">
      <div class="game-prompt">
        <div class={st === 'lost' ? 'balloon landed' : 'balloon'}>
          <svg width={BASE_R * 2 + 8} height={BASE_R * 2 + 48} viewBox={`0 0 ${BASE_R * 2 + 8} ${BASE_R * 2 + 48}`} aria-hidden="true">
            <circle class="balloon-body" cx={BASE_R + 4} cy={BASE_R + 4} r={r} />
            <line class="balloon-string" x1={BASE_R + 4} y1={BASE_R + 4 + r} x2={BASE_R + 4} y2={BASE_R * 2 + 48} />
          </svg>
          <ImageCue cue={task.cue} size={CUE} src={defaultSrc} />
        </div>
        <HintButton speak={() => speak(task.word.en)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class="letters">
        {shown.map((c, i) => (
          <span key={i} class={letterClass}>{c === '_' ? '' : c}</span>
        ))}
      </div>
      {st === 'lost' ? (
        <button type="button" class="btn btn-primary next" onClick={() => finish('wrong')}>
          Next
        </button>
      ) : (
        <Keyboard onKey={onKey} disabled={st === 'playing' ? s.guessed : ALL} />
      )}
    </div>
  );
}
