import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import content from './content.json';
import type { Content, Word } from './schema';
import { defaultSrc } from '../ui/image-src';

const c = content as unknown as Content;
const words: Word[] = c.levels.flatMap((l) => l.words);

describe('content', () => {
  it('has nine levels with a numeric version', () => {
    expect(c.levels.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(typeof c.version).toBe('number');
  });

  it('every word has id, en, he, image, level', () => {
    expect(words.length).toBe(88);
    for (const w of words) {
      for (const k of ['id', 'en', 'he', 'image'] as const) {
        expect(typeof w[k], `${w.id}.${k}`).toBe('string');
        expect(w[k].length, `${w.id}.${k}`).toBeGreaterThan(0);
      }
      expect(typeof w.level).toBe('number');
    }
  });

  it('every level lists sentence-pick (and build-sentence)', () => {
    for (const l of c.levels) {
      expect(l.games, `L${l.level}`).toContain('sentence-pick');
      expect(l.games, `L${l.level}`).toContain('build-sentence');
    }
  });

  it('every level lists the new games', () => {
    for (const l of c.levels) for (const g of ['feed', 'memory', 'type-word', 'parrot', 'potion', 'detective', 'stones', 'planner'] as const) expect(l.games, `L${l.level}`).toContain(g);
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
    expect([wave.he, wave.heF, wave.heInf, wave.hePast, wave.hePastF]).toEqual(['מנופף לשלום', 'מנופפת לשלום', 'לנופף לשלום', 'נופף לשלום', 'נופפה לשלום']);
    const wash = byId('wash')!;
    expect([wash.he, wash.heF, wash.heInf, wash.hePast, wash.hePastF]).toEqual(['מתרחץ', 'מתרחצת', 'להתרחץ', 'התרחץ', 'התרחצה']);
    expect(byId('friend')!.image).toBe('emoji:1f9d1-200d-1f91d-200d-1f9d1');
  });

  it('tags are valid: animals and people are animate, people are also person, foods are food, things untagged', () => {
    const TAGS = ['animate', 'person', 'day', 'place', 'time', 'food'];
    for (const w of words) {
      for (const t of w.tags ?? []) expect(TAGS, `${w.id} tag ${t}`).toContain(t);
      if (w.tags?.includes('person')) expect(w.tags, w.id).toContain('animate');
      if (w.tags) expect(w.pos, w.id).toBe('noun');
    }
    for (const w of words.filter((x) => x.level === 1)) expect(w.tags, w.id).toEqual(['animate']);
    for (const w of words.filter((x) => x.level === 4)) expect(w.tags, w.id).toEqual(['animate', 'person']);
    for (const w of words.filter((x) => x.level === 3)) expect(w.tags, w.id).toEqual(['food']);
    for (const w of words.filter((x) => x.level === 7)) expect(w.tags, w.id).toBeUndefined();
    for (const w of words.filter((x) => x.level === 9)) expect(w.tags, w.id).toEqual(['place']);
  });

  it('level 8: seven days tagged day with cal:1-7 cards, plus today/morning/night; all uncountable', () => {
    const l8 = words.filter((w) => w.level === 8);
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    expect(l8.map((w) => w.id)).toEqual([...days, 'today', 'morning', 'night']);
    days.forEach((id, i) => {
      const w = l8.find((x) => x.id === id)!;
      expect(w.tags, id).toEqual(['day']);
      expect(w.image, id).toBe(`cal:${i + 1}`);
      expect(w.en, id).toMatch(/^[A-Z][a-z]+$/);
    });
    for (const w of l8) {
      expect(w.countable, w.id).toBe(false);
      expect(w.hePlural, w.id).toBeUndefined();
      expect(w.pos, w.id).toBe('noun');
    }
    for (const id of ['today', 'morning', 'night']) expect(l8.find((w) => w.id === id)!.tags, id).toEqual(['time']);
    expect(l8.map((w) => w.he)).toEqual(['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת', 'היום', 'בוקר', 'לילה']);
    expect(l8.find((w) => w.id === 'saturday')!.gender).toBe('f');
  });

  it('level 9: eight countable places with their preposition; the only level with two patterns', () => {
    const l9 = words.filter((w) => w.level === 9);
    expect(l9.map((w) => [w.id, w.he, w.gender, w.hePlural, w.prep])).toEqual([
      ['park', 'פארק', 'm', 'פארקים', 'in'],
      ['garden', 'גינה', 'f', 'גינות', 'in'],
      ['car', 'מכונית', 'f', 'מכוניות', 'in'],
      ['beach', 'חוף', 'm', 'חופים', 'on'],
      ['forest', 'יער', 'm', 'יערות', 'in'],
      ['room', 'חדר', 'm', 'חדרים', 'in'],
      ['street', 'רחוב', 'm', 'רחובות', 'on'],
      ['farm', 'חווה', 'f', 'חוות', 'on'],
    ]);
    expect(l9.find((w) => w.id === 'car')!.image).toBe('emoji:1f697');
    expect(words.some((w) => w.id === 'school')).toBe(false);
    for (const w of words) if (w.prep !== undefined) expect(w.pos, w.id).toBe('noun');
    for (const l of c.levels) expect(l.patterns.length, `L${l.level}`).toBe(l.level === 9 ? 2 : 1);
    expect(c.levels[8].patterns.map((p) => p.id)).toEqual(['p9-adj-subj-ing-place', 'p9-yesterday-place']);
    expect(c.levels[7].patterns.map((p) => p.id)).toEqual(['p8-on-day-i']);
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

  it("every emoji image is 'emoji:' + 4-5 hex chars (or a ZWJ sequence of them), every swatch is 'swatch:#rrggbb', every calendar card 'cal:1-7'", () => {
    for (const w of words) {
      if (w.image.startsWith('emoji:')) expect(w.image, w.id).toMatch(/^emoji:[0-9a-f]{4,5}(-[0-9a-f]{4,5})*$/);
      else if (w.image.startsWith('cal:')) expect(w.image, w.id).toMatch(/^cal:[1-7]$/);
      else expect(w.image, w.id).toMatch(/^swatch:#[0-9a-f]{6}$/);
    }
  });

  it('spelling-eligible words contain letters only (capitalised day names allowed)', () => {
    for (const w of words) expect(w.en, w.id).toMatch(/^[A-Za-z]+$/);
  });

  it('every template slot named in en/he exists in slots', () => {
    for (const l of c.levels) {
      for (const p of l.patterns) {
        for (const t of p.templates) {
          const text = [...t.en, t.he].join(' ');
          for (const m of text.matchAll(/\{([A-Z]+)(?:\+s|\+ing|\+ed|\.inf|\.past|\.prep|:[^}]*)?\}/g)) {
            if (m[1] === 'ZE' || m[1] === 'HU') continue;
            expect(Object.keys(t.slots), `${p.id} {${m[1]}}`).toContain(m[1]);
          }
        }
      }
    }
  });
});
