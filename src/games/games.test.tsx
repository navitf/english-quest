import { describe, expect, it } from 'vitest';
import { render } from 'preact-render-to-string';
import content from '../content/content.json';
import type { Content } from '../content/schema';
import { seeded } from '../engine/rng';
import type { Slot } from '../engine/scheduler';
import { buildTask } from '../engine/task-builder';
import { HearAndTap, type HearAndTapTask } from './HearAndTap';
import { PictureMatch, type PictureMatchTask } from './PictureMatch';
import { WordMatch, type WordMatchTask } from './WordMatch';
import type { Task } from './types';

const c = content as unknown as Content;
const seen = new Set(c.levels.flatMap((l) => l.words).map((w) => w.id));
const englishWords = c.levels.flatMap((l) => l.words).map((w) => w.en.toLowerCase());
const task = (over: Partial<Slot>, seed = 1): Task =>
  buildTask({ itemId: 'cat', kind: 'word', mode: 0, game: 'picture-match', introduce: false, ...over }, c, seen, seeded(seed));
const base = { onResult: () => {}, speak: () => {}, he: '' };
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;
const alts = (html: string) => [...html.matchAll(/ alt(?:="([^"]*)")?/g)].map((m) => m[1] ?? '');

describe('PictureMatch', () => {
  for (const mode of [0, 1] as const) {
    it(`mode ${mode}: renders the word and ${mode === 0 ? 3 : 4} picture cards`, () => {
      const t = task({ mode }) as PictureMatchTask;
      const html = render(<PictureMatch {...base} task={t} />);
      expect(html).toContain(`>${t.word.en}<`);
      expect(count(html, /class="choice choice-card/g)).toBe(t.choices.length);
      expect(html).toContain(`choices-${t.choices.length}`);
      expect(html).toContain('aria-label="hint"');
    });
  }
  it('no English word in any alt, and no Hebrew visible', () => {
    const t = task({ mode: 1 }) as PictureMatchTask;
    const html = render(<PictureMatch {...base} task={t} />);
    expect(alts(html).length).toBeGreaterThan(0);
    for (const a of alts(html)) expect(englishWords).not.toContain(a.toLowerCase());
    for (const a of alts(html)) expect(a).toBe('');
    expect(html).not.toContain(t.he);
  });
});

describe('WordMatch', () => {
  it('modes 0–1 show the picture and word buttons', () => {
    const t = task({ game: 'word-match', mode: 0 }) as WordMatchTask;
    expect(t.showPicture).toBe(true);
    const html = render(<WordMatch {...base} task={t} />);
    expect(count(html, /class="choice choice-word/g)).toBe(t.choices.length);
    for (const w of t.choices) expect(html).toContain(`>${w}<`);
    expect(html).not.toContain('Listen');
  });
  it('mode 2 renders no <img> and a Listen prompt', () => {
    const t = task({ game: 'word-match', mode: 2, itemId: 'cat' }) as WordMatchTask;
    expect(t.showPicture).toBe(false);
    const html = render(<WordMatch {...base} task={t} />);
    expect(html).not.toContain('<img');
    expect(html).toContain('Listen');
    expect(count(html, /class="choice choice-word/g)).toBe(t.choices.length);
  });
});

describe('HearAndTap', () => {
  it('renders the sentence and exactly objects.length scene objects', () => {
    for (let s = 0; s < 10; s++) {
      const t = task({ game: 'hear-and-tap', itemId: 'apple', mode: (s % 3) as 0 | 1 | 2 }, s) as HearAndTapTask;
      const html = render(<HearAndTap {...base} task={t} />);
      expect(html).toContain(`<span class="prompt-sentence">${t.sentence}</span>`);
      expect(count(html, /class="scene-obj/g)).toBe(t.objects.length);
      expect(html).toContain('class="scene"');
      for (const a of alts(html)) expect(a).toBe('');
    }
  });
});
