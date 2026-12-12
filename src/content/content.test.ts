import { describe, it, expect } from 'vitest';
import content from './content.json';
import type { Content, Word } from './schema';

const c = content as unknown as Content;
const words: Word[] = c.levels.flatMap((l) => l.words);

describe('content', () => {
  it('has three levels with a numeric version', () => {
    expect(c.levels.map((l) => l.level)).toEqual([1, 2, 3]);
    expect(typeof c.version).toBe('number');
  });

  it('every word has id, en, he, image, level', () => {
    expect(words.length).toBe(30);
    for (const w of words) {
      for (const k of ['id', 'en', 'he', 'image'] as const) {
        expect(typeof w[k], `${w.id}.${k}`).toBe('string');
        expect(w[k].length, `${w.id}.${k}`).toBeGreaterThan(0);
      }
      expect(typeof w.level).toBe('number');
    }
  });

  it('ids are unique across levels', () => {
    const ids = words.map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('nouns have gender; countable nouns have hePlural; adjectives have heF', () => {
    for (const w of words) {
      if (w.pos === 'noun') {
        expect(['m', 'f'], w.id).toContain(w.gender);
        if (w.countable !== false) expect(w.hePlural, w.id).toBeTruthy();
      } else {
        expect(w.heF, w.id).toBeTruthy();
      }
    }
  });

  it("every emoji image is 'emoji:' + 4-5 hex chars, every swatch is 'swatch:#rrggbb'", () => {
    for (const w of words) {
      if (w.image.startsWith('emoji:')) expect(w.image, w.id).toMatch(/^emoji:[0-9a-f]{4,5}$/);
      else expect(w.image, w.id).toMatch(/^swatch:#[0-9a-f]{6}$/);
    }
  });

  it('spelling-eligible words contain letters only', () => {
    for (const w of words) expect(w.en, w.id).toMatch(/^[a-z]+$/);
  });

  it('every template slot named in en/he exists in slots', () => {
    for (const l of c.levels) {
      for (const p of l.patterns) {
        for (const t of p.templates) {
          const text = [...t.en, t.he].join(' ');
          for (const m of text.matchAll(/\{([A-Z]+)(?:\+s)?\}/g)) {
            if (m[1] === 'ZE' || m[1] === 'HU') continue;
            expect(Object.keys(t.slots), `${p.id} {${m[1]}}`).toContain(m[1]);
          }
        }
      }
    }
  });
});
