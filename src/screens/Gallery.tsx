import { LineArt } from '../coloring/LineArt';
import { pagePrize, pageSrc, type PagePrize } from '../room/catalog';
import type { Progress } from '../storage/progress-store';
import { Button } from '../ui/Button';

interface Props {
  progress: Progress;
  onPick: (pageId: string) => void;
  onBack: () => void;
}

/** Unlocked coloring pages; locked ones are not shown. */
export function Gallery({ progress, onPick, onBack }: Props) {
  const pages = progress.unlocked.map(pagePrize).filter((p): p is PagePrize => !!p);
  return (
    <div class="gallery">
      <h2 class="gallery-title">My coloring pages</h2>
      <div class="gallery-grid">
        {pages.map((p) => (
          <button key={p.id} type="button" class="gallery-page" aria-label={p.name} onClick={() => onPick(p.id)}>
            <LineArt src={pageSrc(p)} fills={progress.art[p.id] ?? {}} class="gallery-thumb" />
          </button>
        ))}
      </div>
      <Button class="gallery-back" onClick={onBack}>
        Back
      </Button>
    </div>
  );
}
