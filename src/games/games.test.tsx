import { describe, expect, it } from 'vitest';
import { render } from 'preact-render-to-string';
import content from '../content/content.json';
import type { Content } from '../content/schema';
import { seeded } from '../engine/rng';
import type { Slot } from '../engine/scheduler';
import { buildTask } from '../engine/task-builder';
import { BalloonHangman, type BalloonHangmanTask } from './BalloonHangman';
import { BuildSentence, type BuildSentenceTask } from './BuildSentence';
import { Feed, type FeedTask } from './Feed';
import { Memory, type MemoryTask } from './MemoryPairs';
import { TypeWord, type TypeWordTask } from './TypeWord';
import { HearAndTap, type HearAndTapTask } from './HearAndTap';
import { PictureMatch, type PictureMatchTask } from './PictureMatch';
import { SentencePick, type SentencePickTask } from './SentencePick';
import { Unscramble, type UnscrambleTask } from './Unscramble';
import { WordMatch, type WordMatchTask } from './WordMatch';
import type { Task } from './types';

const c = content as unknown as Content;
const seen = new Set(c.levels.flatMap((l) => l.words).map((w) => w.id));
const englishWords = c.levels.flatMap((l) => l.words).map((w) => w.en.toLowerCase());
const task = (over: Partial<Slot>, seed = 1): Task =>
  buildTask({ itemId: 'cat', kind: 'word', mode: 0, game: 'picture-match', introduce: false, ...over }, c, seen, seeded(seed), true);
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

describe('BuildSentence', () => {
  it('renders the tray tiles, empty slots, picture and a disabled Check', () => {
    for (const itemId of ['p1-it-is-a', 'p2-the-noun-is-color', 'p3-i-have-i-like']) {
      const t = task({ game: 'build-sentence', kind: 'pattern', itemId }) as BuildSentenceTask;
      const html = render(<BuildSentence {...base} task={t} />);
      expect(count(html, /class="tile tile-tray/g)).toBe(t.tiles.length);
      expect(count(html, /class="slot slot-empty/g)).toBe(t.sentence.en.length);
      expect(html).toMatch(/<button[^>]*class="btn btn-primary check"[^>]*disabled/);
      expect(html).toContain('aria-label="hint"');
      for (const a of alts(html)) expect(a).toBe('');
      expect(html).not.toContain(t.he);
    }
  });
});

describe('BuildSentence long sentences', () => {
  it('7-8 tile sentences get the compact wrapping layout; short ones do not', () => {
    for (const itemId of ['p9-adj-subj-ing-place', 'p9-yesterday-place']) {
      const t = task({ game: 'build-sentence', kind: 'pattern', itemId }) as BuildSentenceTask;
      const html = render(<BuildSentence {...base} task={t} />);
      expect(html).toContain('class="game build-sentence long"');
      expect(count(html, /class="tile tile-tray/g)).toBe(t.sentence.en.length);
    }
    const short = task({ game: 'build-sentence', kind: 'pattern', itemId: 'p8-on-day-i' }) as BuildSentenceTask;
    expect(render(<BuildSentence {...base} task={short} />)).toContain('class="game build-sentence"');
  });
});

describe('BalloonHangman', () => {
  it('renders masked tiles, a balloon svg, 26 keys and no "Game over"', () => {
    const t = task({ game: 'balloon-hangman', kind: 'spelling', itemId: 'spell:rabbit' }) as BalloonHangmanTask;
    const html = render(<BalloonHangman {...base} task={t} />);
    const tiles = [...html.matchAll(/<span class="letter[^"]*">([^<]*)<\/span>/g)];
    expect(tiles).toHaveLength(t.word.en.length);
    for (const m of tiles) expect(m[1]).toBe('');
    expect(html).toContain('<svg');
    expect(count(html, /class="kbd-key"/g)).toBe(26);
    expect(html).not.toMatch(/game over/i);
    for (const a of alts(html)) expect(a).toBe('');
    expect(html).not.toContain(t.he);
  });
});

describe('Unscramble', () => {
  it('renders one bag tile and one empty slot per letter, no visible answer and no "Game over"', () => {
    for (const itemId of ['spell:cat', 'spell:rabbit', 'spell:run']) {
      const t = task({ game: 'unscramble', kind: 'spelling', itemId }) as UnscrambleTask;
      const html = render(<Unscramble {...base} task={t} />);
      expect(html).toContain('class="bag"');
      const tiles = [...html.matchAll(/class="tile bag-tile"[^>]*>([^<]*)</g)].map((m) => m[1]);
      expect(tiles).toHaveLength(t.word.en.length);
      expect(tiles).toEqual(t.letters);
      const slots = [...html.matchAll(/class="slot slot-empty"[^>]*>([^<]*)</g)];
      expect(slots).toHaveLength(t.word.en.length);
      for (const m of slots) expect(m[1]).toBe('');
      expect(html).not.toContain(`>${t.word.en}<`);
      expect(html).not.toMatch(/game over/i);
      expect(html).not.toMatch(/class="btn btn-primary check"/);
      expect(html).toContain('aria-label="hint"');
      expect(alts(html).length).toBeGreaterThan(0);
      for (const a of alts(html)) expect(a).toBe('');
      expect(html).not.toContain(t.he);
    }
  });
});

describe('SentencePick', () => {
  it('renders 3 sentence buttons, the picture and a hint; the sentence is not shown outside the buttons', () => {
    for (const itemId of ['p1-it-is-a', 'p8-on-day-i', 'p9-adj-subj-ing-place']) {
      for (const mode of [0, 1] as const) {
        const t = task({ game: 'sentence-pick', kind: 'pattern', itemId, mode }) as SentencePickTask;
        const html = render(<SentencePick {...base} task={t} />);
        const buttons = [...html.matchAll(/<button[^>]*class="choice choice-sentence[^"]*"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
        expect(buttons).toEqual(t.choices);
        const outside = html.replace(/<button[^>]*class="choice choice-sentence[\s\S]*?<\/button>/g, '');
        expect(outside).not.toContain(t.sentence.text);
        expect(outside).not.toContain(t.sentence.en.join(' '));
        expect(html).toContain('aria-label="hint"');
        expect(html).not.toContain(t.he);
        expect(html).not.toMatch(/game over/i);
        for (const a of alts(html)) expect(a).toBe('');
      }
    }
  });
});

describe('Feed', () => {
  it('renders the companion with a mouth, an ear bubble and 4 floating items; the sentence is not written', () => {
    for (const itemId of ['apple', 'banana', 'milk']) {
      for (let sd = 0; sd < 4; sd++) {
        const t = task({ game: 'feed', itemId }, sd) as FeedTask;
        const html = render(<Feed {...base} task={t} companionKind="dog" />);
        expect(html).toContain('class="feed-mouth"');
        expect(html).toContain('companion-dog.svg');
        expect(html).toMatch(/class="feed-bubble"[\s\S]*👂/);
        expect(count(html, /class="feed-item/g)).toBe(4);
        expect(html).not.toContain(t.speak);
        expect(html).not.toContain('I want');
        expect(html).toContain('aria-label="hint"');
        expect(html).not.toContain(t.he);
        expect(html).not.toMatch(/game over/i);
        for (const a of alts(html)) expect(a).toBe('');
      }
    }
  });
  it('defaults to the cat companion when none is given', () => {
    const t = task({ game: 'feed', itemId: 'apple' }) as FeedTask;
    expect(render(<Feed {...base} task={t} />)).toContain('companion-cat.svg');
  });
});

describe('Memory', () => {
  it('renders 6 (modes 0-1) or 8 (mode 2) face-down cards with no word or picture showing', () => {
    for (const [mode, n] of [[0, 6], [1, 6], [2, 8]] as const) {
      const t = task({ game: 'memory', itemId: 'dog', mode }) as MemoryTask;
      const html = render(<Memory {...base} task={t} />);
      expect(count(html, /class="memory-card/g)).toBe(n);
      expect(html).toContain(`memory-board cards-${n}`);
      for (const k of t.cards) expect(html).not.toContain(`>${k.en}<`);
      expect(html).not.toContain('<img');
      expect(html).toContain('aria-label="hint"');
      expect(html).not.toContain(t.he);
      expect(html).not.toMatch(/game over/i);
    }
  });
});

describe('TypeWord', () => {
  it('renders one empty slot per letter, a keyboard with backspace and an ear; the word is never shown', () => {
    for (const itemId of ['spell:cat', 'spell:rabbit', 'spell:monday']) {
      for (const mode of [0, 1, 2] as const) {
        const t = task({ game: 'type-word', kind: 'spelling', itemId, mode }) as TypeWordTask;
        const html = render(<TypeWord {...base} task={t} />);
        expect(count(html, /class="slot slot-empty/g)).toBe(t.word.en.length);
        expect(count(html, /class="kbd-key"/g)).toBe(26);
        expect(html).toContain('aria-label="backspace"');
        expect(html).toContain('aria-label="listen"');
        expect(html).not.toContain(`>${t.word.en}<`);
        expect(html).not.toContain(`>${t.word.en.toLowerCase()}<`);
        const picture = /<img|class="cal-card"/;
        if (mode === 2) expect(html).not.toMatch(picture);
        else expect(html).toMatch(picture);
        expect(html).toContain('aria-label="hint"');
        expect(html).not.toContain(t.he);
        expect(html).not.toMatch(/game over/i);
        for (const a of alts(html)) expect(a).toBe('');
      }
    }
  });
});

