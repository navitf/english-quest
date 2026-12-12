import { useEffect, useRef, useState } from 'preact/hooks';
import { choiceClass, RESULT_DELAY_MS, reveal, type Outcome } from './feedback';

interface Opts {
  correct: number;
  onResult: (r: Outcome) => void;
  speak: (t: string) => void;
  /** Spoken on a correct first choice. */
  yes: string;
  /** Spoken (the right answer) on a wrong first choice. */
  correctText: string;
}

/**
 * Shared first-tap-decides choice logic. The caller should key the game component by task
 * so a new task starts with fresh state.
 */
export function useChoice({ correct, onResult, speak, yes, correctText }: Opts) {
  const [chosen, setChosen] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(false);
  const latest = useRef(onResult);
  latest.current = onResult;

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const finish = (r: Outcome) => {
    if (done.current) return;
    done.current = true;
    latest.current(r);
  };

  const tap = (i: number) => {
    if (done.current) return;
    if (chosen === null) {
      setChosen(i);
      if (reveal(correct, i) === 'correct') {
        speak(yes);
        timer.current = setTimeout(() => finish('correct'), RESULT_DELAY_MS);
      } else {
        speak(correctText);
      }
      return;
    }
    // After a wrong choice only the glowing correct one does anything.
    if (chosen !== correct && i === correct) finish('wrong');
  };

  return { tap, chosen, cls: (i: number) => choiceClass({ chosen, correct }, i) };
}

/** Speak `text` once on mount (and again if it changes). */
export function useSpeakOnMount(speak: (t: string) => void, text: string) {
  const s = useRef(speak);
  s.current = speak;
  useEffect(() => {
    s.current(text);
  }, [text]);
}

/** Pause between the end of the first reading and the second one (mode 0). */
export const AGAIN_GAP_MS = 600;

/**
 * Reads `text`, waits for that reading to finish, then AGAIN_GAP_MS, then reads it again — only if
 * `wanted()` still holds (not answered, still mounted). Never cuts the first reading off.
 */
export function speakTwice(speak: (t: string) => void | Promise<void>, text: string, wanted: () => boolean): void {
  Promise.resolve(speak(text)).then(() => {
    if (!wanted()) return;
    setTimeout(() => {
      if (wanted()) void speak(text);
    }, AGAIN_GAP_MS);
  });
}

/** setTimeout that is cleared automatically when the component unmounts. */
export function useTimeouts() {
  const ids = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      for (const id of ids.current) clearTimeout(id);
    },
    [],
  );
  return (fn: () => void, ms: number) => {
    ids.current.push(setTimeout(fn, ms));
  };
}
