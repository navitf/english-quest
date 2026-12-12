import { useEffect, useRef, useState } from 'preact/hooks';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';
import { RESULT_DELAY_MS } from './feedback';
import { isComplete, newSequence, position, tap as tapSeq, type SequenceState } from './sequence';
import type { GameProps, Task } from './types';
import { useTimeouts } from './use-choice';

export type ParrotTask = Extract<Task, { game: 'parrot' }>;
export type ParrotProps = Omit<GameProps, 'task'> & { task: ParrotTask };

/** Pause between the parrot's words. */
export const PARROT_GAP_MS = 500;
/** A word that never reports its end (no audio) moves on after this long. */
const WORD_MAX_MS = 2500;
const SHAKE_MS = 500;
const PIC = 110;

type Phase = 'listen' | 'tap' | 'correct' | 'reveal';

/** Simon the parrot: hear 2-4 words, then tap their pictures in the same order. */
export function Parrot({ task, onResult, speak, onLookup }: ParrotProps) {
  const later = useTimeouts();
  const [phase, setPhase] = useState<Phase>('listen');
  const [talking, setTalking] = useState(true);
  const [seq, setSeq] = useState<SequenceState>(() => newSequence(task.sequence.map((x) => x.id)));
  const [shaking, setShaking] = useState<string | null>(null);
  const done = useRef(false);
  const say = useRef(speak);
  say.current = speak;
  const words = task.sequence.map((x) => x.en);

  const wait = (ms: number) => new Promise<void>((r) => later(r, ms));
  /** The whole sequence, word by word with gaps; resolves never once unmounted (timers cleared). */
  const recite = async () => {
    setTalking(true);
    for (const w of words) {
      await Promise.race([Promise.resolve(say.current(w)), wait(WORD_MAX_MS)]);
      await wait(PARROT_GAP_MS);
    }
    setTalking(false);
    setPhase((p) => (p === 'listen' ? 'tap' : p));
  };

  useEffect(() => {
    void recite();
  }, []);

  const finish = (r: 'correct' | 'wrong') => {
    if (done.current) return;
    done.current = true;
    onResult(r);
  };

  const tap = (id: string) => {
    if (phase !== 'tap' || talking || done.current) return;
    const next = tapSeq(seq, id);
    if (next === seq) return;
    setSeq(next);
    if (next.misses > seq.misses) {
      setShaking(id);
      later(() => setShaking(null), SHAKE_MS);
      if (next.misses === 1) {
        void recite();
      } else {
        setPhase('reveal');
        speak(words.join(', '));
      }
      return;
    }
    if (isComplete(next)) {
      setPhase('correct');
      speak('Great!');
      later(() => finish('correct'), RESULT_DELAY_MS);
    } else {
      speak(task.sequence[next.done - 1].en);
    }
  };

  const badge = (id: string) => {
    if (phase === 'reveal') {
      const i = task.sequence.findIndex((x) => x.id === id);
      return i < 0 ? null : i + 1;
    }
    return position(seq, id);
  };
  const picClass = (id: string) => {
    const n = badge(id);
    if (phase === 'correct' && n !== null) return 'parrot-pic placed glow sparkle';
    if (phase === 'reveal') return n !== null ? 'parrot-pic placed glow' : 'parrot-pic dim';
    if (shaking === id) return 'parrot-pic shake';
    return n !== null ? 'parrot-pic placed' : 'parrot-pic';
  };

  return (
    <div class="game parrot">
      <div class="game-prompt">
        <span class={`parrot-bird${talking ? ' talking' : ''}${phase === 'correct' ? ' sparkle' : ''}`} aria-hidden="true">
          🦜
        </span>
        <HintButton speak={() => speak(words.join(', '))} he={task.he} onLookup={onLookup ?? (() => {})} />
      </div>
      <div class={`parrot-pictures${phase === 'listen' ? ' waiting' : ''}`}>
        {task.pictures.map((p) => {
          const n = badge(p.id);
          return (
            <button
              key={p.id}
              type="button"
              class={picClass(p.id)}
              disabled={phase === 'listen'}
              onClick={() => tap(p.id)}
            >
              <ImageCue cue={p.cue} size={PIC} src={defaultSrc} />
              {n !== null && <span class="order-badge">{n}</span>}
            </button>
          );
        })}
      </div>
      {phase === 'reveal' && (
        <button type="button" class="btn btn-primary next" onClick={() => finish('wrong')}>
          Next
        </button>
      )}
    </div>
  );
}
