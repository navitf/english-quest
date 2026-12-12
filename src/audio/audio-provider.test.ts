import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTtsAudio, nullAudio } from './audio-provider';

type Voice = { name: string; lang: string; localService: boolean };

class FakeUtterance {
  text: string;
  voice: Voice | null = null;
  lang = '';
  rate = 1;
  pitch = 0;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

function makeSynth(initial: Voice[] = []) {
  let voices = initial;
  const listeners = new Set<() => void>();
  const spoken: FakeUtterance[] = [];
  const synth = {
    getVoices: () => voices,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    speak: vi.fn((u: FakeUtterance) => {
      spoken.push(u);
    }),
    cancel: vi.fn(),
  };
  return {
    synth: synth as unknown as SpeechSynthesis,
    raw: synth,
    spoken,
    listeners,
    setVoices(v: Voice[]) {
      voices = v;
    },
    fire() {
      listeners.forEach((fn) => fn());
    },
  };
}

const U = FakeUtterance as unknown as typeof SpeechSynthesisUtterance;
const us: Voice = { name: 'US', lang: 'en-US', localService: true };
const gb: Voice = { name: 'GB', lang: 'en-GB', localService: true };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('nullAudio', () => {
  it('is unavailable and silent', async () => {
    expect(nullAudio.available).toBe(false);
    await nullAudio.speak('hi');
    nullAudio.stop();
  });
});

describe('createTtsAudio', () => {
  it('resolves available when voices arrive 500 ms later via voiceschanged', async () => {
    const f = makeSynth();
    const p = createTtsAudio(f.synth, 2000, U);
    await vi.advanceTimersByTimeAsync(500);
    f.setVoices([us]);
    f.fire();
    const audio = await p;
    expect(audio.available).toBe(true);
    expect(f.listeners.size).toBe(0);
  });

  it('detects voices by polling when no event fires', async () => {
    const f = makeSynth();
    const p = createTtsAudio(f.synth, 2000, U);
    await vi.advanceTimersByTimeAsync(600);
    f.setVoices([us]);
    await vi.advanceTimersByTimeAsync(250);
    expect((await p).available).toBe(true);
  });

  it('unavailable after waitMs with no voices; stops watching after 60 s', async () => {
    const f = makeSynth();
    const p = createTtsAudio(f.synth, 2000, U);
    await vi.advanceTimersByTimeAsync(2000);
    const audio = await p;
    expect(audio.available).toBe(false);
    await audio.speak('hello');
    expect(f.raw.speak).not.toHaveBeenCalled();
    expect(f.listeners.size).toBe(1); // still watching for late voices
    await vi.advanceTimersByTimeAsync(60_000);
    expect(f.listeners.size).toBe(0);
    f.setVoices([us]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(audio.available).toBe(false);
  });

  it('waits 5 s by default', async () => {
    const f = makeSynth();
    let resolved = false;
    void createTtsAudio(f.synth, undefined, U).then(() => (resolved = true));
    await vi.advanceTimersByTimeAsync(4900);
    expect(resolved).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(resolved).toBe(true);
  });

  it('voices arriving at 10 s (polled) flip available to true and notify', async () => {
    const f = makeSynth();
    const p = createTtsAudio(f.synth, 5000, U);
    await vi.advanceTimersByTimeAsync(5000);
    const audio = await p;
    expect(audio.available).toBe(false);
    const cb = vi.fn();
    audio.onChange!(cb);
    await vi.advanceTimersByTimeAsync(5000); // t = 10 s
    f.setVoices([gb, us]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(audio.available).toBe(true);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(f.listeners.size).toBe(0);
    void audio.speak('cat');
    expect(f.spoken[0].voice).toBe(us);
  });

  it('late voices via voiceschanged flip available immediately', async () => {
    const f = makeSynth();
    const p = createTtsAudio(f.synth, 5000, U);
    await vi.advanceTimersByTimeAsync(5000);
    const audio = await p;
    await vi.advanceTimersByTimeAsync(5000);
    f.setVoices([us]);
    f.fire();
    expect(audio.available).toBe(true);
  });

  it('prefers en-US over en-GB', async () => {
    const f = makeSynth([gb, us]);
    const audio = await createTtsAudio(f.synth, 2000, U);
    void audio.speak('hi');
    expect(f.spoken[0].voice).toBe(us);
  });

  it('speak uses rate 0.85 and the chosen voice', async () => {
    const f = makeSynth([gb, us]);
    const audio = await createTtsAudio(f.synth, 2000, U);
    void audio.speak('cat');
    const u = f.spoken[0];
    expect(f.raw.cancel).toHaveBeenCalled();
    expect(u.text).toBe('cat');
    expect(u.rate).toBe(0.85);
    expect(u.pitch).toBe(1);
    expect(u.lang).toBe('en-US');
    expect(u.voice).toBe(us);
  });

  it('speak resolves when onend fires', async () => {
    const f = makeSynth([us]);
    const audio = await createTtsAudio(f.synth, 2000, U);
    let done = false;
    void audio.speak('cat').then(() => (done = true));
    await vi.advanceTimersByTimeAsync(10);
    expect(done).toBe(false);
    f.spoken[0].onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
  });

  it('speak resolves via the safety timeout when no event fires', async () => {
    const f = makeSynth([us]);
    const audio = await createTtsAudio(f.synth, 2000, U);
    let done = false;
    void audio.speak('cat').then(() => (done = true));
    await vi.advanceTimersByTimeAsync(2999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it('stop cancels synthesis', async () => {
    const f = makeSynth([us]);
    const audio = await createTtsAudio(f.synth, 2000, U);
    audio.stop();
    expect(f.raw.cancel).toHaveBeenCalled();
  });
});
