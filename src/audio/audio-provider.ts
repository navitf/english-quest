export interface AudioProvider {
  /** May flip from false to true later (voices installed/loaded late); re-read it on render. */
  readonly available: boolean;
  speak(text: string): Promise<void>;
  stop(): void;
  /** Subscribes to `available` changes; returns an unsubscribe function. */
  onChange?(cb: () => void): () => void;
}

export const nullAudio: AudioProvider = {
  available: false,
  speak: async () => {},
  stop() {},
};

const POLL_MS = 250;
/** After an initial "no voice", keep watching this long for voices that load late. */
export const LATE_VOICE_MS = 60_000;
const LATE_POLL_MS = 1000;

function waitForVoices(synth: SpeechSynthesis, waitMs: number): Promise<SpeechSynthesisVoice[]> {
  const now = synth.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    let poll: ReturnType<typeof setInterval>;
    let deadline: ReturnType<typeof setTimeout>;
    const hasAdd = typeof synth.addEventListener === 'function';
    const finish = () => {
      clearInterval(poll);
      clearTimeout(deadline);
      if (hasAdd) synth.removeEventListener('voiceschanged', check);
      else synth.onvoiceschanged = null;
      resolve(synth.getVoices());
    };
    const check = () => {
      if (synth.getVoices().length > 0) finish();
    };
    if (hasAdd) synth.addEventListener('voiceschanged', check);
    else synth.onvoiceschanged = check;
    poll = setInterval(check, POLL_MS);
    deadline = setTimeout(finish, waitMs);
  });
}

const norm = (lang: string) => lang.replace('_', '-').toLowerCase();

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const us = voices.filter((v) => norm(v.lang).startsWith('en-us'));
  return (
    us.find((v) => v.localService) ??
    us[0] ??
    voices.find((v) => norm(v.lang).startsWith('en')) ??
    null
  );
}

/**
 * Waits up to `waitMs` for an English voice. If none arrives, resolves unavailable but keeps a
 * `voiceschanged` listener and a 1 s poll for up to `lateMs`; when a voice turns up the same
 * provider becomes available in place and `onChange` subscribers are notified.
 */
export async function createTtsAudio(
  synth: SpeechSynthesis,
  waitMs = 5000,
  Utterance: typeof SpeechSynthesisUtterance = globalThis.SpeechSynthesisUtterance,
  lateMs = LATE_VOICE_MS,
): Promise<AudioProvider> {
  let voice = pickVoice(await waitForVoices(synth, waitMs));
  const listeners = new Set<() => void>();

  const provider: AudioProvider = {
    get available() {
      return voice !== null;
    },
    speak(text) {
      const v = voice;
      if (!v) return Promise.resolve();
      synth.cancel();
      return new Promise<void>((resolve) => {
        const u = new Utterance(text);
        u.voice = v;
        u.lang = 'en-US';
        u.rate = 0.85;
        u.pitch = 1;
        const timer = setTimeout(resolve, Math.max(3000, text.length * 150));
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        u.onend = done;
        u.onerror = done;
        synth.speak(u);
      });
    },
    stop() {
      synth.cancel();
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };

  if (!voice) {
    const hasAdd = typeof synth.addEventListener === 'function';
    const stopWatching = () => {
      clearInterval(poll);
      clearTimeout(deadline);
      if (hasAdd) synth.removeEventListener('voiceschanged', check);
      else if (synth.onvoiceschanged === check) synth.onvoiceschanged = null;
    };
    const check = () => {
      const v = pickVoice(synth.getVoices());
      if (!v) return;
      voice = v;
      stopWatching();
      listeners.forEach((fn) => fn());
    };
    if (hasAdd) synth.addEventListener('voiceschanged', check);
    else synth.onvoiceschanged = check;
    const poll = setInterval(check, LATE_POLL_MS);
    const deadline = setTimeout(stopWatching, lateMs);
  }
  return provider;
}
