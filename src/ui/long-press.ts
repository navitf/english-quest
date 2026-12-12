export interface LongPressOpts {
  holdMs: number;
  onTap: () => void;
  onLong: () => void;
  now?: () => number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
}

export interface LongPress {
  down(): void;
  up(): void;
  cancel(): void;
}

/** Pure tap / long-press state machine. Up before holdMs -> onTap; timer fires -> onLong (next up swallowed). */
export function createLongPress(opts: LongPressOpts): LongPress {
  const set = opts.setTimeout ?? ((fn: () => void, ms: number) => globalThis.setTimeout(fn, ms));
  const clear =
    opts.clearTimeout ?? ((id: unknown) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>));
  let timer: unknown = null;
  let pressed = false;

  const stop = () => {
    if (timer !== null) clear(timer);
    timer = null;
  };

  return {
    down() {
      stop();
      pressed = true;
      timer = set(() => {
        timer = null;
        pressed = false;
        opts.onLong();
      }, opts.holdMs);
    },
    up() {
      if (!pressed) return;
      pressed = false;
      stop();
      opts.onTap();
    },
    cancel() {
      pressed = false;
      stop();
    },
  };
}
