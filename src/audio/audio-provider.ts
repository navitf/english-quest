export interface AudioProvider {
  available: boolean;
  speak(text: string): Promise<void>;
  stop(): void;
}

export const nullAudio: AudioProvider = {
  available: false,
  speak: async () => {},
  stop() {},
};

const POLL_MS = 250;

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

export async function createTtsAudio(
  synth: SpeechSynthesis,
  waitMs = 2000,
  Utterance: typeof SpeechSynthesisUtterance = globalThis.SpeechSynthesisUtterance,
): Promise<AudioProvider> {
  const voice = pickVoice(await waitForVoices(synth, waitMs));
  if (!voice) return { available: false, speak: async () => {}, stop() {} };
  return {
    available: true,
    speak(text) {
      synth.cancel();
      return new Promise<void>((resolve) => {
        const u = new Utterance(text);
        u.voice = voice;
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
  };
}
