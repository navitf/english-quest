import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import content from './content.json';
import type { Content, Word } from './schema';
import { defaultSrc } from '../ui/image-src';

const c = content as unknown as Content;
const words: Word[] = c.levels.flatMap((l) => l.words);

describe('content', () => {
  it('has seven levels with a numeric version', () => {
    expect(c.levels.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(typeof c.version).toBe('number');
  });

  it('every word has id, en, he, image, level', () => {
    expect(words.length).toBe(70);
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

  it('verbs have enS, enIng, he, heF, heInf; enEd implies hePast + hePastF', () => {
    const verbs = words.filter((w) => w.pos === 'verb');
    expect(verbs.length).toBe(20);
    for (const w of verbs) {
      for (const k of ['enS', 'enIng', 'he', 'heF', 'heInf'] as const) expect(w[k], `${w.id}.${k}`).toBeTruthy();
      if (w.enEd !== undefined) {
        expect(w.hePast, w.id).toBeTruthy();
        expect(w.hePastF, w.id).toBeTruthy();
      }
    }
    for (const w of words.filter((x) => x.level === 6)) expect(w.enEd, w.id).toBeTruthy();
    for (const w of words.filter((x) => x.level === 5)) expect(w.enEd, w.id).toBeUndefined();
  });

  it('subjectTag is a valid tag on verbs only; level-6 fixes (wash, wave) are in', () => {
    const PERSON_ONLY = ['read', 'cook', 'paint', 'talk', 'play', 'sing', 'wash', 'climb', 'laugh', 'smile', 'help'];
    for (const w of words) {
      if (w.subjectTag !== undefined) expect(w.pos, w.id).toBe('verb');
      if (w.pos === 'verb') expect(w.subjectTag, w.id).toBe(PERSON_ONLY.includes(w.id) ? 'person' : undefined);
    }
    const byId = (id: string) => words.find((w) => w.id === id);
    expect(byId('look')).toBeUndefined();
    const wave = byId('wave')!;
    expect([wave.en, wave.enS, wave.enIng, wave.enEd, wave.image]).toEqual(['wave', 'waves', 'waving', 'waved', 'emoji:1f44b']);
    expect([wave.he, wave.heF, wave.heInf, wave.hePast, wave.hePastF]).toEqual(['מנופף', 'מנופפת', 'לנופף', 'נופף', 'נופפה']);
    const wash = byId('wash')!;
    expect([wash.he, wash.heF, wash.heInf, wash.hePast, wash.hePastF]).toEqual(['מתרחץ', 'מתרחצת', 'להתרחץ', 'התרחץ', 'התרחצה']);
    expect(byId('friend')!.image).toBe('emoji:1f9d1-200d-1f91d-200d-1f9d1');
  });

  it('tags are valid: animals and people are animate, people are also person, things untagged', () => {
    const TAGS = ['animate', 'person'];
    for (const w of words) {
      for (const t of w.tags ?? []) expect(TAGS, `${w.id} tag ${t}`).toContain(t);
      if (w.tags?.includes('person')) expect(w.tags, w.id).toContain('animate');
      if (w.tags) expect(w.pos, w.id).toBe('noun');
    }
    for (const w of words.filter((x) => x.level === 1)) expect(w.tags, w.id).toEqual(['animate']);
    for (const w of words.filter((x) => x.level === 4)) expect(w.tags, w.id).toEqual(['animate', 'person']);
    for (const w of words.filter((x) => x.level === 3 || x.level === 7)) expect(w.tags, w.id).toBeUndefined();
  });

  it('every emoji image has a file in public/img (ZWJ sequences included)', () => {
    for (const w of words)
      if (w.image.startsWith('emoji:'))
        expect(existsSync(join(process.cwd(), 'public', 'img', `${w.id}.svg`)), w.id).toBe(true);
  });

  it('image-src maps every emoji (ZWJ sequences too) to the word-id file', () => {
    for (const w of words)
      if (w.image.startsWith('emoji:')) expect(defaultSrc(w.image), w.id).toMatch(new RegExp(`img/${w.id}\\.svg$`));
    expect(defaultSrc('emoji:1f9d1-200d-1f3eb')).toMatch(/img\/teacher\.svg$/);
  });

  it('emoji images are unique across words', () => {
    const imgs = words.filter((w) => w.image.startsWith('emoji:')).map((w) => w.image);
    expect(new Set(imgs).size).toBe(imgs.length);
  });

  it("every emoji image is 'emoji:' + 4-5 hex chars (or a ZWJ sequence of them), every swatch is 'swatch:#rrggbb'", () => {
    for (const w of words) {
      if (w.image.startsWith('emoji:')) expect(w.image, w.id).toMatch(/^emoji:[0-9a-f]{4,5}(-[0-9a-f]{4,5})*$/);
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
          for (const m of text.matchAll(/\{([A-Z]+)(?:\+s|\+ing|\+ed|\.inf|\.past|:[^}]*)?\}/g)) {
            if (m[1] === 'ZE' || m[1] === 'HU') continue;
            expect(Object.keys(t.slots), `${p.id} {${m[1]}}`).toContain(m[1]);
          }
        }
      }
    }
  });
});
