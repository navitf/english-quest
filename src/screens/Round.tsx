import { useEffect, useRef, useState } from 'preact/hooks';
import type { AudioProvider } from '../audio/audio-provider';
import type { Content } from '../content/schema';
import { seeded } from '../engine/rng';
import { advance, advanceIntro, isFinished, startRound, type RoundState } from '../engine/round-runner';
import { composeRound, materializeItems } from '../engine/scheduler';
import { applyResult } from '../engine/srs';
import { buildTask } from '../engine/task-builder';
import type { Result } from '../engine/types';
import { GameView } from '../games/GameView';
import type { Task } from '../games/types';
import type { Progress } from '../storage/progress-store';
import { Introduce, introFor, type IntroInfo } from './Introduce';
import { finishRound, type RewardInfo } from './round-finish';

interface Props {
  progress: Progress;
  setProgress: (p: Progress) => void;
  audio: AudioProvider;
  content: Content;
  onFinish: (reward: RewardInfo) => void;
}

const seenIds = (p: Progress) => new Set(Object.values(p.items).filter((s) => s.seen).map((s) => s.id));

interface Setup {
  progress: Progress;
  round: RoundState;
  rnd: () => number;
  startedAt: number;
}

function setup(p: Progress, content: Content, audioAvailable: boolean): Setup {
  const now = Date.now();
  const rnd = seeded(now);
  const progress = { ...p, items: materializeItems(p, content) };
  return { progress, round: startRound(composeRound(progress, content, now, rnd, audioAvailable)), rnd, startedAt: now };
}

/** Plays one round: introduce slots and game tasks in order, saving after every result. */
export function Round({ progress, setProgress, audio, content, onFinish }: Props) {
  const [init] = useState(() => setup(progress, content, audio.available));
  const [st, setSt] = useState(init.round);
  const latest = useRef(init.progress);
  const tasks = useRef(new Map<number, Task | IntroInfo>());
  const finished = useRef(false);
  const handled = useRef(-1); // index whose result was already taken (guards double taps)

  const save = (p: Progress) => {
    latest.current = p;
    setProgress(p);
  };

  const finish = (s: RoundState) => {
    if (finished.current) return;
    finished.current = true;
    const { progress: p, reward } = finishRound(latest.current, content, s.correct, Date.now() - init.startedAt, new Date());
    save(p);
    onFinish(reward);
  };

  useEffect(() => {
    save(init.progress); // persist materialized item states
    if (isFinished(init.round)) finish(init.round);
    return () => audio.stop();
  }, []);

  const record = (itemId: string, r: Result) => {
    const p = latest.current;
    const state = p.items[itemId];
    if (!state) return;
    save({ ...p, items: { ...p.items, [itemId]: applyResult(state, r, Date.now(), p.round) } });
  };

  const next = (s: RoundState) => {
    handled.current = st.index;
    setSt(s);
    if (isFinished(s)) finish(s);
  };

  if (isFinished(st)) return <div class="round" />;

  const slot = st.slots[st.index];
  const speak = (t: string) => void audio.speak(t);
  const onLookup = () => record(slot.itemId, 'hint');
  let view = tasks.current.get(st.index);
  if (!view) {
    const seen = seenIds(latest.current);
    view = slot.introduce ? introFor(slot, content, seen) : buildTask(slot, content, seen, init.rnd, audio.available);
    tasks.current.set(st.index, view);
  }

  return (
    <div class="round">
      <div class="round-dots" aria-label={`${st.index + 1} / ${st.slots.length}`}>
        {st.slots.map((_, i) => (
          <span key={i} class={`round-dot${i < st.index ? ' done' : i === st.index ? ' now' : ''}`} />
        ))}
      </div>
      <div class="round-body">
        {'game' in view ? (
          <GameView
            key={st.index}
            task={view}
            he={view.he}
            speak={speak}
            onLookup={onLookup}
            onResult={(r) => {
              if (handled.current === st.index) return;
              record(slot.itemId, r);
              next(advance(st, r));
            }}
          />
        ) : (
          <Introduce
            key={st.index}
            info={view}
            speak={speak}
            onLookup={onLookup}
            onDone={() => {
              if (handled.current === st.index) return;
              record(slot.itemId, 'introduced');
              next(advanceIntro(st));
            }}
          />
        )}
      </div>
    </div>
  );
}
