const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

interface Props {
  onKey: (ch: string) => void;
  disabled?: Set<string>;
  onBackspace?: () => void;
}

export function Keyboard({ onKey, disabled, onBackspace }: Props) {
  return (
    <div class="kbd">
      {ROWS.map((row, r) => (
        <div class="kbd-row" key={row}>
          {[...row].map((ch) => (
            <button
              type="button"
              key={ch}
              class="kbd-key"
              disabled={disabled?.has(ch) ?? false}
              onClick={() => onKey(ch)}
            >
              {ch}
            </button>
          ))}
          {r === ROWS.length - 1 && onBackspace && (
            <button type="button" class="kbd-key kbd-back" aria-label="backspace" onClick={onBackspace}>
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
