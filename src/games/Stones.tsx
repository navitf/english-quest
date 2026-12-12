import { useRef, useState } from 'preact/hooks';
import { companionSrc } from '../screens/Welcome';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import { RESULT_DELAY_MS } from './feedback';
import { isCorrect, isFull, placeTile, rightAt as rightIn, unplaceTile, type Slots } from './tile-order';
import type { GameProps, Task } from './types';
import { useSpeakOnMount, useTimeouts } from './use-choice';

export type StonesTask = Extract<Task, { game: 'stones' }>;
export type StonesProps = Omit<GameProps, 'task'> & { task: StonesTask };

/** How long the wrong stones shake (and the splash shows) before the right order appears. */
const SHAKE_MS = 700;
const PIC = 110;

type Phase = 'build' | 'correct' | 'wrong' | 'reveal';

/** Story stepping stones: put the three sentences on the stones in the pictures' order. */
export function Stones({ task, onResult, speak, onLookup, companionKind }: StonesProps) {
  useSpeakOnMount(speak, task.speak);
  const later = useTimeouts();
  const answer = task.story.map((s) => s.text);
  const [slots, setSlots] = useState<Slots>(() => answer.map(() => null));
  const [phase, setPhase] = useState<Phase>('build');
  const done = useRef(false);
  const placed = new Set(slots.filter((s): s is number => s !== null));

  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const check = (next: Slots) => {
    if (isCorrect(next, answer, task.tiles)) {
      setPhase('correct');
      speak('Great!');
      later(() => finish('correct'), RESULT_DELAY_MS);
    } else {
      setPhase('wrong');
      later(() => {
        setPhase('reveal');
        speak(answer.join(' '));
      }, SHAKE_MS);
    }
  };

  const place = (tile: number) => {
    if (phase !== 'build') return;
    const next = placeTile(slots, tile);
    if (next === slots) return;
    setSlots(next);
    speak(task.tiles[tile]);
    if (isFull(next)) check(next);
  };
  const unplace = (i: number) => {
    if (phase === 'build') setSlots(unplaceTile(slots, i));
  };

  const stoneClass = (i: number) => {
    if (phase === 'reveal') return 'stone stone-filled glow';
    if (slots[i] === null) return 'stone stone-empty';
    if (phase === 'correct') return 'stone stone-filled glow sparkle';
    if (phase === 'wrong' && !rightIn(slots, answer, task.tiles, i)) return 'stone stone-filled shake';
    return 'stone stone-filled';
  };

  return (
    <div class="game stones">
      <div class="game-prompt">
        <div class="story-pics">
          {task.pictures.map((cue, i) => (
            <span key={i} class="story-pic">
              <span class="story-num">{i + 1}</span>
              <ImageCue cue={cue} size={PIC} src={defaultSrc} />
            </span>
          ))}
        </div>
        <HintButton speak={() => speak(task.speak)} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class={`river${phase === 'wrong' ? ' splash' : ''}`}>
        <img
          class={`stones-companion${phase === 'correct' ? ' hop' : ''}`}
          src={companionSrc(companionKind ?? 'cat')}
          alt=""
          draggable={false}
        />
        {slots.map((s, i) => (
          <button key={i} type="button" class={stoneClass(i)} disabled={phase !== 'build' || s === null} onClick={() => unplace(i)}>
            <span class="story-num">{i + 1}</span>
            {phase === 'reveal' ? answer[i] : s === null ? '' : task.tiles[s]}
          </button>
        ))}
      </div>
      <div class="tray story-tray">
        {task.tiles.map((text, i) =>
          placed.has(i) || phase === 'reveal' ? null : (
            <button key={i} type="button" class="tile tile-tray story-tile" onClick={() => place(i)}>
              {text}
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
