import { useCallback, useEffect, useState } from 'preact/hooks';
import { createTtsAudio, nullAudio, type AudioProvider } from './audio/audio-provider';
import rawContent from './content/content.json';
import type { Content } from './content/schema';
import { seeded } from './engine/rng';
import type { Slot } from './engine/scheduler';
import { buildTask } from './engine/task-builder';
import { BalloonHangman } from './games/BalloonHangman';
import { BuildSentence } from './games/BuildSentence';
import { HearAndTap } from './games/HearAndTap';
import { PictureMatch } from './games/PictureMatch';
import { WordMatch } from './games/WordMatch';
import { Home } from './screens/Home';
import { Welcome } from './screens/Welcome';
import { defaultProgress, loadProgress, saveProgress, type Progress } from './storage/progress-store';

const content = rawContent as unknown as Content;

export type Screen = 'loading' | 'welcome' | 'home' | 'round' | 'reward' | 'parent';

function makeAudio(): Promise<AudioProvider> {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return Promise.resolve(nullAudio);
  }
  return createTtsAudio(window.speechSynthesis).catch(() => nullAudio);
}

/** Dev-only: `?game=picture-match|word-match|hear-and-tap|build-sentence|balloon-hangman[&item=…][&mode=0|1|2]` renders one game. */
const DEV_GAME = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('game') : null;

function DevGame({ game }: { game: string }) {
  const params = new URLSearchParams(location.search);
  const [audio, setAudio] = useState<AudioProvider>(nullAudio);
  const [seed, setSeed] = useState(1);
  useEffect(() => {
    makeAudio().then(setAudio);
  }, []);

  const mode = Number(params.get('mode') ?? seed % 3) as Slot['mode'];
  const kind: Slot['kind'] = game === 'build-sentence' ? 'pattern' : game === 'balloon-hangman' ? 'spelling' : 'word';
  const defaultItem = kind === 'pattern' ? 'p1-it-is-a' : kind === 'spelling' ? 'spell:cat' : 'cat';
  const slot: Slot = { itemId: params.get('item') ?? defaultItem, kind, mode, game: game as Slot['game'], introduce: false };
  const seen = new Set(content.levels[0].words.map((w) => w.id));
  const task = buildTask(slot, content, seen, seeded(seed));
  const props = {
    speak: (t: string) => {
      console.log('[dev] speak', t);
      void audio.speak(t);
    },
    he: task.he,
    onLookup: () => console.log('[dev] hint lookup'),
    onResult: (r: 'correct' | 'wrong') => {
      console.log('[dev] result', r);
      setSeed((s) => s + 1);
    },
  };
  switch (task.game) {
    case 'picture-match':
      return <PictureMatch key={seed} {...props} task={task} />;
    case 'word-match':
      return <WordMatch key={seed} {...props} task={task} />;
    case 'hear-and-tap':
      return <HearAndTap key={seed} {...props} task={task} />;
    case 'build-sentence':
      return <BuildSentence key={seed} {...props} task={task} />;
    case 'balloon-hangman':
      return <BalloonHangman key={seed} {...props} task={task} />;
  }
}

export function App() {
  if (DEV_GAME) return <DevGame game={DEV_GAME} />;
  return <MainApp />;
}

function MainApp() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [progress, setProgressState] = useState<Progress | null>(null);
  const [audio, setAudio] = useState<AudioProvider>(nullAudio);

  const setProgress = useCallback((p: Progress) => {
    setProgressState(p);
    saveProgress(p).catch((err) => console.error('saveProgress failed', err));
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([
      loadProgress(content).catch(() => defaultProgress(content.version)),
      makeAudio(),
    ]).then(([p, a]) => {
      if (!alive) return;
      setProgressState(p);
      setAudio(a);
      setScreen(p.companion ? 'home' : 'welcome');
    });
    return () => {
      alive = false;
    };
  }, []);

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
          audio={audio}
          onPlay={() => setScreen('round')}
          onParentGate={() => setScreen('parent')}
        />
      );
    case 'round':
      return <div>round</div>;
    case 'reward':
      return <div>reward</div>;
    case 'parent':
      return <div>parent</div>;
  }
}
