import { useCallback, useEffect, useState } from 'preact/hooks';
import { createTtsAudio, nullAudio, type AudioProvider } from './audio/audio-provider';
import rawContent from './content/content.json';
import type { Content } from './content/schema';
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

export function App() {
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
