import { useEffect, useRef, useState } from 'preact/hooks';
import type { AudioProvider } from '../audio/audio-provider';
import type { Content } from '../content/schema';
import { seeded } from '../engine/rng';
import {
  advance,
  advanceIntro,
  dropLaterSlots,
  gradeOnceInRound,
  isFinished,
  startRound,
  type RoundState,
} from '../engine/round-runner';
import { composeRound, materializeItems } from '../engine/scheduler';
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
  const [st, setStState] = useState(init.round);
  const stRef = useRef(init.round);
  const setSt = (s: RoundState) => {
    stRef.current = s;
    setStState(s);
  };
  const latest = useRef(init.progress);
  const graded = useRef<ReadonlySet<string>>(new Set()); // items whose first graded answer is taken
  const hinted = useRef(new Set<string>()); // at most one 'hint' per item per round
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
    const g = gradeOnceInRound(state, r, Date.now(), p.round, graded.current);
    graded.current = g.graded;
    if (g.state !== state) save({ ...p, items: { ...p.items, [itemId]: g.state } });
  };

  const next = (s: RoundState) => {
    handled.current = stRef.current.index;
    setSt(s);
    if (isFinished(s)) finish(s);
  };

  /** Hebrew lookup: recorded once per item per round; the item's later slots this round go away. */
  const onLookup = (itemId: string) => {
    if (hinted.current.has(itemId)) return;
    hinted.current.add(itemId);
    record(itemId, 'hint');
    setSt(dropLaterSlots(stRef.current, itemId));
  };

  if (isFinished(st)) return <div class="round" />;

  const slot = st.slots[st.index];
  const speak = (t: string) => audio.speak(t);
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
            companionKind={progress.companion?.kind}
            onLookup={() => onLookup(slot.itemId)}
            onResult={(r) => {
              if (handled.current === stRef.current.index) return;
              record(slot.itemId, r);
              next(advance(stRef.current, r));
            }}
          />
        ) : (
          <Introduce
            key={st.index}
            info={view}
            speak={speak}
            onDone={() => {
              if (handled.current === stRef.current.index) return;
              record(slot.itemId, 'introduced');
              next(advanceIntro(stRef.current));
            }}
          />
        )}
      </div>
    </div>
  );
}
