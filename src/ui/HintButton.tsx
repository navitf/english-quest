import { useEffect, useRef, useState } from 'preact/hooks';
import { createLongPress, type LongPress } from './long-press';

interface Props {
  speak: () => void;
  he: string;
  onLookup: () => void;
}

const HOLD_MS = 600;
const BUBBLE_MS = 3000;

export function HintButton({ speak, he, onLookup }: Props) {
  const [showHe, setShowHe] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ speak, onLookup });
  latest.current = { speak, onLookup };

  const lp = useRef<LongPress | null>(null);
  if (!lp.current) {
    lp.current = createLongPress({
      holdMs: HOLD_MS,
      onTap: () => latest.current.speak(),
      onLong: () => {
        setShowHe(true);
        if (hideTimer.current) clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setShowHe(false), BUBBLE_MS);
        latest.current.onLookup();
      },
    });
  }

  useEffect(
    () => () => {
      lp.current?.cancel();
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  return (
    <span class="hint">
      <button
        type="button"
        class="hint-btn"
        aria-label="hint"
        onPointerDown={() => lp.current!.down()}
        onPointerUp={() => lp.current!.up()}
        onPointerCancel={() => lp.current!.cancel()}
        onPointerLeave={() => lp.current!.cancel()}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span aria-hidden="true">👂</span>
      </button>
      {showHe && (
        <span class="hint-bubble" dir="rtl" lang="he" role="status">
          {he}
        </span>
      )}
    </span>
  );
}
