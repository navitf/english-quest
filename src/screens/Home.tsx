import { useEffect, useRef } from 'preact/hooks';
import type { AudioProvider } from '../audio/audio-provider';
import { he } from '../i18n/he';
import type { Progress } from '../storage/progress-store';
import { Button } from '../ui/Button';
import { createLongPress, type LongPress } from '../ui/long-press';
import { companionSrc } from './Welcome';

interface Props {
  progress: Progress;
  audio: AudioProvider;
  onPlay: () => void;
  onParentGate: () => void;
}

const PARENT_HOLD_MS = 3000;

export function Home({ progress, audio, onPlay, onParentGate }: Props) {
  const gateCb = useRef(onParentGate);
  gateCb.current = onParentGate;
  const gate = useRef<LongPress | null>(null);
  if (!gate.current) {
    gate.current = createLongPress({ holdMs: PARENT_HOLD_MS, onTap: () => {}, onLong: () => gateCb.current() });
  }
  useEffect(() => () => gate.current?.cancel(), []);

  const companion = progress.companion;

  return (
    <div class="home">
      <div class="home-room">
        {companion && (
          <>
            <img
              class="home-companion"
              src={companionSrc(companion.kind)}
              alt=""
              draggable={false}
              onPointerDown={() => gate.current!.down()}
              onPointerUp={() => gate.current!.up()}
              onPointerCancel={() => gate.current!.cancel()}
              onPointerLeave={() => gate.current!.cancel()}
              onContextMenu={(e) => e.preventDefault()}
            />
            <div class="home-name">{companion.name}</div>
          </>
        )}
      </div>
      <div class="home-side">
        <div class="home-stars">
          <span class="home-star" aria-hidden="true">★</span>
          <span>{progress.stars}</span>
        </div>
        <Button variant="primary" class="home-play" onClick={onPlay}>
          Play
        </Button>
        {!audio.available && (
          <p class="home-novoice" dir="rtl" lang="he">
            {he.noVoice}
          </p>
        )}
      </div>
    </div>
  );
}
