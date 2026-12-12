import { useState } from 'preact/hooks';
import rawContent from '../content/content.json';
import { applyFills } from '../coloring/line-art';
import { useLineArt } from '../coloring/LineArt';
import { pagePrize, pageSrc } from '../room/catalog';
import { Button } from '../ui/Button';

/** The level-2 colour words' swatches. */
export const PALETTE: string[] = rawContent.levels
  .filter((l) => l.level === 2)
  .flatMap((l) => l.words.map((w) => w.image))
  .filter((img) => img.startsWith('swatch:'))
  .map((img) => img.slice('swatch:'.length));

interface Props {
  pageId: string;
  fills: Record<string, string>;
  /** Saves the fills and leaves (Done and Back both use it, so work is never lost). */
  onDone: (fills: Record<string, string>) => void;
  /** Leaves without saving; only offered when there is nothing to save (load error). */
  onBack: () => void;
}

export function Coloring({ pageId, fills: saved, onDone, onBack }: Props) {
  const page = pagePrize(pageId);
  const [state, retry] = useLineArt(page ? pageSrc(page) : null);
  const [fills, setFills] = useState<Record<string, string>>(saved);
  const [colour, setColour] = useState(PALETTE[0]);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!page || state.status === 'error') {
    return (
      <div class="coloring coloring-error">
        <p class="coloring-msg">{page ? 'Oops! The picture did not load.' : 'This page is not here.'}</p>
        <div class="coloring-actions">
          {page && <Button onClick={retry}>Try again</Button>}
          <Button onClick={onBack}>Back</Button>
        </div>
      </div>
    );
  }

  const tap = (e: MouseEvent) => {
    const el = (e.target as Element | null)?.closest?.('[data-i]');
    const i = el?.getAttribute('data-i');
    setConfirmClear(false);
    if (i == null) return;
    setFills((f) => ({ ...f, [i]: colour }));
  };

  const clear = () => {
    if (!confirmClear) return setConfirmClear(true);
    setFills({});
    setConfirmClear(false);
  };

  return (
    <div class="coloring">
      <div
        class="coloring-picture"
        role="img"
        aria-label={page.name}
        onClick={tap}
        {...(state.status === 'ready' ? { dangerouslySetInnerHTML: { __html: applyFills(state.art, fills) } } : {})}
      />
      <div class="coloring-side">
        <div class="palette">
          {PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              class={c === colour ? 'swatch selected' : 'swatch'}
              style={{ background: c }}
              aria-label={c}
              aria-pressed={c === colour}
              onClick={() => {
                setColour(c);
                setConfirmClear(false);
              }}
            />
          ))}
        </div>
        <div class="coloring-actions">
          <Button class="coloring-back" onClick={() => onDone(fills)}>
            Back
          </Button>
          <Button class={confirmClear ? 'coloring-clear confirm' : 'coloring-clear'} onClick={clear}>
            {confirmClear ? 'Clear all?' : 'Clear'}
          </Button>
          <Button variant="primary" class="coloring-done" onClick={() => onDone(fills)}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
