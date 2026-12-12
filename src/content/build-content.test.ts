import { describe, expect, it } from 'vitest';
import { validateLevel, validatePreps } from '../../scripts/build-content.mjs';

const verb = {
  id: 'swim', en: 'swim', he: 'שוחה', heF: 'שוחה', heInf: 'לשחות', enS: 'swims', enIng: 'swimming', pos: 'verb', image: 'emoji:1f3ca', level: 8,
};
const day = { id: 'monday', en: 'Monday', he: 'יום שני', pos: 'noun', gender: 'm', countable: false, tags: ['day'], image: 'cal:2', level: 8 };
const level = (en: string[], over: Record<string, unknown> = {}) => ({
  level: 8,
  name: 'Days',
  games: ['picture-match', 'build-sentence'],
  words: [day, verb],
  patterns: [
    {
      id: 'p8-x',
      name: 'x',
      level: 8,
      heExplain: 'x',
      templates: [{ en, he: 'ב{DAY} אני {VERB}', slots: { DAY: { pos: 'noun', tag: 'day' }, VERB: { pos: 'verb' } } }],
    },
  ],
  ...over,
});

describe('build-content validation', () => {
  it('accepts a VERB slot without SUBJ when the template says a literal "I"', () => {
    expect(() => validateLevel('l.json', level(['On', '{DAY}', 'I', '{VERB}']))).not.toThrow();
  });
  it('rejects a VERB template with neither SUBJ nor "I"', () => {
    expect(() => validateLevel('l.json', level(['On', '{DAY}', 'we', '{VERB}']))).toThrow(/SUBJ/);
  });
  it('prep is in/on and for nouns only', () => {
    const place = { id: 'park', en: 'park', he: 'פארק', pos: 'noun', gender: 'm', hePlural: 'פארקים', tags: ['place'], prep: 'in', image: 'emoji:1f3de', level: 8 };
    expect(() => validateLevel('l.json', level(['On', '{DAY}', 'I', '{VERB}'], { words: [day, verb, place] }))).not.toThrow();
    expect(() => validateLevel('l.json', level(['On', '{DAY}', 'I', '{VERB}'], { words: [day, verb, { ...place, prep: 'at' }] }))).toThrow(/prep/);
    expect(() => validateLevel('l.json', level(['On', '{DAY}', 'I', '{VERB}'], { words: [day, { ...verb, prep: 'in' }] }))).toThrow(/prep/);
  });
  it('{X.prep} requires every word that fits slot X to have a prep', () => {
    const place = { id: 'park', en: 'park', he: 'פארק', pos: 'noun', gender: 'm', hePlural: 'פארקים', tags: ['place'], prep: 'in', image: 'emoji:1f3de', level: 8 };
    const tpl = { en: ['I', '{VERB}', '{PLACE.prep}', 'the', '{PLACE}'], he: 'אני {VERB} ב{PLACE}', slots: { VERB: { pos: 'verb' }, PLACE: { pos: 'noun', tag: 'place' } } };
    const lv = (words: unknown[]) => ({ ...level(['I', '{VERB}']), words, patterns: [{ id: 'p8-y', name: 'y', level: 8, heExplain: 'y', templates: [tpl] }] });
    expect(() => validatePreps([lv([verb, place])])).not.toThrow();
    expect(() => validatePreps([lv([verb, place, { ...place, id: 'yard', prep: undefined }])])).toThrow(/prep/);
  });
  it('slot excludeIds must be an array of word ids', () => {
    const withEx = (ex: unknown) =>
      level(['On', '{DAY}', 'I', '{VERB}'], {
        patterns: [{ id: 'p8-x', name: 'x', level: 8, heExplain: 'x', templates: [{ en: ['On', '{DAY}', 'I', '{VERB}'], he: 'ב{DAY} אני {VERB}', slots: { DAY: { pos: 'noun', tag: 'day' }, VERB: { pos: 'verb', excludeIds: ex } } }] }],
      });
    expect(() => validateLevel('l.json', withEx(['wash']))).not.toThrow();
    expect(() => validateLevel('l.json', withEx('wash'))).toThrow(/excludeIds/);
  });
  it('accepts cal:1-7 images and day/place tags; rejects cal:8', () => {
    const place = { id: 'park', en: 'park', he: 'פארק', pos: 'noun', gender: 'm', hePlural: 'פארקים', tags: ['place'], image: 'emoji:1f3de', level: 8 };
    expect(() => validateLevel('l.json', level(['On', '{DAY}', 'I', '{VERB}'], { words: [day, verb, place] }))).not.toThrow();
    const bad = { ...day, image: 'cal:8' };
    expect(() => validateLevel('l.json', level(['On', '{DAY}', 'I', '{VERB}'], { words: [bad, verb] }))).toThrow(/image/);
  });
});
