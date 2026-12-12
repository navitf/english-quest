import { useState } from 'preact/hooks';
import type { Progress } from '../storage/progress-store';
import { Button } from '../ui/Button';
import { Keyboard } from '../ui/Keyboard';

export type CompanionKind = NonNullable<Progress['companion']>['kind'];

export const COMPANIONS: { kind: CompanionKind; label: string }[] = [
  { kind: 'cat', label: 'Cat' },
  { kind: 'dog', label: 'Dog' },
  { kind: 'bunny', label: 'Bunny' },
  { kind: 'fox', label: 'Fox' },
];

export const companionSrc = (kind: CompanionKind) => `${import.meta.env.BASE_URL}img/companion-${kind}.svg`;

export const MAX_NAME = 12;
export const displayName = (name: string) => (name ? name[0].toUpperCase() + name.slice(1) : '');

interface Props {
  onDone: (companion: NonNullable<Progress['companion']>) => void;
}

export function Welcome({ onDone }: Props) {
  const [kind, setKind] = useState<CompanionKind | null>(null);
  const [name, setName] = useState('');
  const ready = kind !== null && name.length >= 1;

  return (
    <div class="welcome">
      <h1>Pick your friend!</h1>
      <div class="welcome-cards">
        {COMPANIONS.map((c) => (
          <button
            type="button"
            key={c.kind}
            class={`welcome-card${kind === c.kind ? ' selected' : ''}`}
            aria-pressed={kind === c.kind}
            onClick={() => setKind(c.kind)}
          >
            <img src={companionSrc(c.kind)} alt="" draggable={false} />
            <span>{c.label}</span>
          </button>
        ))}
      </div>
      <div class="welcome-name" aria-live="polite">
        {displayName(name) || ' '}
      </div>
      <Keyboard
        onKey={(ch) => setName((n) => (n.length < MAX_NAME ? n + ch : n))}
        onBackspace={() => setName((n) => n.slice(0, -1))}
      />
      <Button
        variant="primary"
        class="welcome-go"
        disabled={!ready}
        onClick={() => kind && name && onDone({ kind, name: displayName(name) })}
      >
        Let's go!
      </Button>
    </div>
  );
}
