import { useState } from 'preact/hooks';
import { Button } from '../ui/Button';
import { he } from '../i18n/he';

interface Props {
  pin: string;
  onOpen: () => void;
  onCancel: () => void;
}

export const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Reusable 4-digit pad. Calls onComplete with the entered code, then clears. */
export function PinPad({ onComplete, error }: { onComplete: (code: string) => boolean | void; error?: string }) {
  const [code, setCode] = useState('');
  const [shake, setShake] = useState(false);
  const press = (d: string) => {
    const next = (code + d).slice(0, 4);
    setCode(next);
    if (next.length === 4) {
      const ok = onComplete(next);
      if (ok === false) {
        setShake(true);
        setTimeout(() => setShake(false), 400);
      }
      setCode('');
    }
  };
  return (
    <div class={`pinpad${shake ? ' shake' : ''}`}>
      <div class="pin-dots" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} class={`pin-dot${i < code.length ? ' filled' : ''}`}>
            {i < code.length ? '●' : '○'}
          </span>
        ))}
      </div>
      <div class="pin-error">{error ?? ''}</div>
      <div class="pin-keys">
        {[...DIGITS, '', '0', 'back'].map((d, i) =>
          d === '' ? (
            <span key={i} />
          ) : d === 'back' ? (
            <Button key={i} class="pin-key" onClick={() => setCode(code.slice(0, -1))}>
              {he.gateBackspace}
            </Button>
          ) : (
            <Button key={i} class="pin-key" onClick={() => press(d)}>
              {d}
            </Button>
          ),
        )}
      </div>
    </div>
  );
}

export function ParentGate({ pin, onOpen, onCancel }: Props) {
  const [error, setError] = useState('');
  return (
    <div class="parent gate" dir="rtl" lang="he">
      <h1>{he.gateTitle}</h1>
      <PinPad
        error={error}
        onComplete={(code) => {
          if (code === pin) {
            onOpen();
            return true;
          }
          setError(he.gateWrong);
          return false;
        }}
      />
      <Button onClick={onCancel}>{he.gateCancel}</Button>
    </div>
  );
}
