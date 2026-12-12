import { useEffect, useState } from 'preact/hooks';
import { applyFills, toLineArt } from './line-art';

const cache = new Map<string, Promise<string>>();

/** Fetches a picture (precached by the service worker) and turns it into line art, once per src. */
export function loadLineArt(src: string): Promise<string> {
  let p = cache.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then(toLineArt);
    p.catch(() => cache.delete(src));
    cache.set(src, p);
  }
  return p;
}

export type LineArtState = { status: 'loading' } | { status: 'ready'; art: string } | { status: 'error' };

/** Loads line art for `src`; a null src never fetches and reports an error. */
export function useLineArt(src: string | null): [LineArtState, () => void] {
  const [state, setState] = useState<LineArtState>(src ? { status: 'loading' } : { status: 'error' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!src) {
      setState({ status: 'error' });
      return;
    }
    let alive = true;
    setState({ status: 'loading' });
    loadLineArt(src).then(
      (art) => alive && setState({ status: 'ready', art }),
      () => alive && setState({ status: 'error' }),
    );
    return () => {
      alive = false;
    };
  }, [src, attempt]);
  return [state, () => setAttempt((a) => a + 1)];
}

interface Props {
  src: string;
  fills: Record<string, string>;
  class?: string;
  /** Shown while loading or if loading fails (e.g. the word's own picture). */
  fallback?: string;
}

/** A coloring page with its stored fills, as inline SVG. */
export function LineArt({ src, fills, class: cls, fallback }: Props) {
  const [state] = useLineArt(src);
  if (state.status !== 'ready') {
    return (
      <div class={cls ? `line-art ${cls}` : 'line-art'}>
        {fallback && <img src={fallback} alt="" draggable={false} />}
      </div>
    );
  }
  return (
    <div class={cls ? `line-art ${cls}` : 'line-art'} dangerouslySetInnerHTML={{ __html: applyFills(state.art, fills) }} />
  );
}
