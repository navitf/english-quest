import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { createTtsAudio, nullAudio, type AudioProvider } from './audio/audio-provider';
import rawContent from './content/content.json';
import type { Content } from './content/schema';
import { seeded } from './engine/rng';
import type { Slot } from './engine/scheduler';
import { buildTask } from './engine/task-builder';
import { GameView } from './games/GameView';
import type { CompanionKind } from './games/types';
import { Coloring } from './screens/Coloring';
import { Gallery } from './screens/Gallery';
import { Home } from './screens/Home';
import { Parent } from './screens/Parent';
import { ParentGate } from './screens/ParentGate';
import { Reward } from './screens/Reward';
import { Round } from './screens/Round';
import type { RewardInfo } from './screens/round-finish';
import { LoadError } from './screens/LoadError';
import { Welcome } from './screens/Welcome';
import { loadProgress, saveProgress, type Progress } from './storage/progress-store';

const content = rawContent as unknown as Content;

export type Screen =
  | 'loading'
  | 'load-error'
  | 'welcome'
  | 'home'
  | 'round'
  | 'reward'
  | 'gate'
  | 'parent'
  | 'gallery'
  | 'coloring';

function makeAudio(): Promise<AudioProvider> {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return Promise.resolve(nullAudio);
  }
  return createTtsAudio(window.speechSynthesis).catch(() => nullAudio);
}

/** Re-renders when the provider's `available` flips (voices that load late). */
function useAudioChanges(audio: AudioProvider) {
  const [, setTick] = useState(0);
  useEffect(() => audio.onChange?.(() => setTick((t) => t + 1)), [audio]);
}

/** Dev-only: `?game=picture-match|word-match|hear-and-tap|build-sentence|sentence-pick|balloon-hangman|unscramble|feed|memory|type-word|parrot|potion|detective|stones|planner[&item=…][&mode=0|1|2][&companion=cat|dog|bunny|fox]` renders one game. */
const DEV_GAME = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('game') : null;

function DevGame({ game }: { game: string }) {
  const params = new URLSearchParams(location.search);
  const [audio, setAudio] = useState<AudioProvider>(nullAudio);
  const [seed, setSeed] = useState(1);
  useEffect(() => {
    makeAudio().then(setAudio);
  }, []);
  useAudioChanges(audio);

  const mode = Number(params.get('mode') ?? seed % 3) as Slot['mode'];
  const kind: Slot['kind'] =
    game === 'build-sentence' || game === 'sentence-pick' || game === 'potion' || game === 'detective' || game === 'stones'
      ? 'pattern'
      : game === 'balloon-hangman' || game === 'unscramble' || game === 'type-word'
        ? 'spelling'
        : 'word';
  const DEFAULT_ITEM: Record<string, string> = {
    memory: 'dog',
    feed: 'apple',
    potion: 'p5-can',
    detective: 'p6-is-ing',
    stones: 'p7-yesterday',
    planner: 'monday',
  };
  const defaultItem = DEFAULT_ITEM[game] ?? (kind === 'pattern' ? 'p1-it-is-a' : kind === 'spelling' ? 'spell:cat' : 'cat');
  const slot: Slot = { itemId: params.get('item') ?? defaultItem, kind, mode, game: game as Slot['game'], introduce: false };
  // Stones only uses seen words (a 3-sentence story), so its dev route treats every word as seen.
  const seenWords = game === 'stones' ? content.levels.flatMap((l) => l.words) : content.levels[0].words;
  const seen = new Set(seenWords.map((w) => w.id));
  const task = buildTask(slot, content, seen, seeded(seed), audio.available);
  const props = {
    speak: (t: string) => {
      console.log('[dev] speak', t);
      return audio.speak(t);
    },
    he: task.he,
    companionKind: (params.get('companion') ?? 'cat') as CompanionKind,
    onLookup: () => console.log('[dev] hint lookup'),
    onResult: (r: 'correct' | 'wrong') => {
      console.log('[dev] result', r);
      setSeed((s) => s + 1);
    },
  };
  return <GameView key={seed} {...props} task={task} />;
}

export function App() {
  if (DEV_GAME) return <DevGame game={DEV_GAME} />;
  return <MainApp />;
}

function MainApp() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [progress, setProgressState] = useState<Progress | null>(null);
  const [audio, setAudio] = useState<AudioProvider>(nullAudio);
  const [reward, setReward] = useState<RewardInfo | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);

  const setProgress = useCallback((p: Progress) => {
    setProgressState(p);
    saveProgress(p).catch((err) => console.error('saveProgress failed', err));
  }, []);

  useAudioChanges(audio);

  // A failed load never falls back to defaults: the first save would overwrite the real store.
  const load = useCallback((audioReady: Promise<AudioProvider>, alive: () => boolean) => {
    setScreen('loading');
    Promise.all([loadProgress(content), audioReady]).then(
      ([p, a]) => {
        if (!alive()) return;
        setProgressState(p);
        setAudio(a);
        setScreen(p.companion ? 'home' : 'welcome');
      },
      (err) => {
        console.error('loadProgress failed', err);
        if (alive()) setScreen('load-error');
      },
    );
  }, []);
  const audioReady = useRef<Promise<AudioProvider> | null>(null);
  audioReady.current ??= makeAudio();

  useEffect(() => {
    let alive = true;
    load(audioReady.current!, () => alive);
    return () => {
      alive = false;
    };
  }, []);

  if (screen === 'load-error') return <LoadError onRetry={() => load(audioReady.current!, () => true)} />;
  if (screen === 'loading' || !progress) return <div class="loading">…</div>;

  switch (screen) {
    case 'welcome':
      return (
        <Welcome
          onDone={(companion) => {
            setProgress({ ...progress, companion });
            setScreen('home');
          }}
        />
      );
    case 'home':
      return (
        <Home
          progress={progress}
          content={content}
          audio={audio}
          onPlay={() => setScreen('round')}
          onPickTopic={(level) => setProgress({ ...progress, currentLevel: level })}
          onParentGate={() => setScreen('gate')}
          onMoveItem={(id, x, y) => setProgress({ ...progress, room: { ...progress.room, [id]: { x, y } } })}
          onColoring={() => setScreen('gallery')}
          onCostume={(id) => setProgress({ ...progress, costume: id })}
        />
      );
    case 'gallery':
      return (
        <Gallery
          progress={progress}
          onPick={(id) => {
            setPageId(id);
            setScreen('coloring');
          }}
          onBack={() => setScreen('home')}
        />
      );
    case 'coloring':
      if (!pageId) return <div class="loading">…</div>;
      return (
        <Coloring
          key={pageId}
          pageId={pageId}
          fills={progress.art[pageId] ?? {}}
          onDone={(fills) => {
            setProgress({ ...progress, art: { ...progress.art, [pageId]: fills } });
            setScreen('gallery');
          }}
          onBack={() => setScreen('gallery')}
        />
      );
    case 'round':
      return (
        <Round
          progress={progress}
          setProgress={setProgress}
          audio={audio}
          content={content}
          onFinish={(r) => {
            setReward(r);
            setScreen('reward');
          }}
        />
      );
    case 'reward':
      if (!reward) return <div class="loading">…</div>;
      return (
        <Reward
          reward={reward}
          nextTopic={content.levels.find((l) => l.level === progress.currentLevel)?.name ?? ''}
          audio={audio}
          onPlayAgain={() => setScreen('round')}
          onHome={() => setScreen('home')}
        />
      );
    case 'gate':
      return <ParentGate pin={progress.parentPin} onOpen={() => setScreen('parent')} onCancel={() => setScreen('home')} />;
    case 'parent':
      return (
        <Parent
          progress={progress}
          setProgress={setProgress}
          content={content}
          onHome={() => setScreen('home')}
          onReset={() => setScreen('welcome')}
        />
      );
  }
}
