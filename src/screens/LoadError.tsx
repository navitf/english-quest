import { he } from '../i18n/he';
import { Button } from '../ui/Button';

/** Shown when saved progress cannot be read. Nothing is saved from here, so the store is never overwritten. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div class="load-error" dir="rtl" lang="he" role="alert">
      <p>{he.loadError}</p>
      <Button variant="primary" onClick={onRetry}>
        {he.retry}
      </Button>
    </div>
  );
}
