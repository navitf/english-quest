import { describe, expect, it } from 'vitest';
import content from '../content/content.json';
import type { Content, Pattern, Word } from '../content/schema';
import { fillTemplate, heDef, sentencesFor } from './sentences';

const c = content as unknown as Content;
const pat = (id: string) => c.levels.flatMap((l) => l.patterns).find((p) => p.id === id)!;
const all = (id: string, max = 9) => sentencesFor(pat(id), c, max);
const find = (id: string, text: string) => all(id).find((s) => s.text === text);

describe('sentencesFor', () => {
  it('It is a cat / זה חתול', () => {
    const s = find('p1-it-is-a', 'It is a cat.')!;
    expect(s.he).toBe('זה חתול');
    expect(s.en).toEqual(['It', 'is', 'a', 'cat']);
    expect(s.wordIds).toEqual(['cat']);
  });
  it('It is a bird / זאת ציפור', () => {
    expect(find('p1-it-is-a', 'It is a bird.')!.he).toBe('זאת ציפור');
  });
  it('The cow is red / הפרה היא אדומה with tint', () => {
    const s = find('p2-the-noun-is-color', 'The cow is red.')!;
    expect(s.he).toBe('הפרה היא אדומה');
    expect(s.cue.tint).toBe('#d62828');
    expect(s.wordIds).toEqual(['cow', 'red']);
  });
  it('masculine noun uses masculine adjective', () => {
    expect(find('p2-the-noun-is-color', 'The cat is red.')!.he).toBe('החתול הוא אדום');
  });
  it('irregular plural: I like fish', () => {
    const s = find('p3-i-have-i-like', 'I like fish.')!;
    expect(s).toBeDefined();
    expect(s.he).toBe('אני אוהבת דגים');
    expect(s.cue.count).toBe(3);
    expect(all('p3-i-have-i-like').some((x) => x.text.includes('fishs'))).toBe(false);
  });
  it('I like apples / אני אוהבת תפוחים with count 3', () => {
    const s = find('p3-i-have-i-like', 'I like apples.')!;
    expect(s.he).toBe('אני אוהבת תפוחים');
    expect(s.cue.count).toBe(3);
  });
  it('likesSingular nouns stay singular in "I like": I like pizza / אני אוהבת פיצה', () => {
    for (const [en, he] of [
      ['pizza', 'פיצה'],
      ['cake', 'עוגה'],
    ]) {
      const s = find('p3-i-have-i-like', `I like ${en}.`)!;
      expect(s, en).toBeDefined();
      expect(s.he).toBe(`אני אוהבת ${he}`);
      expect(s.cue.count).toBeUndefined();
    }
    expect(find('p3-i-have-i-like', 'I like pizzas.')).toBeUndefined();
    expect(find('p3-i-have-i-like', 'I have a pizza.')!.he).toBe('יש לי פיצה');
  });
  it('uncountable excluded from countable template but allowed with +s', () => {
    expect(find('p3-i-have-i-like', 'I have a milk.')).toBeUndefined();
    const s = find('p3-i-have-i-like', 'I like milk.')!;
    expect(s.he).toBe('אני אוהבת חלב');
    expect(s.cue.count).toBeUndefined();
  });
  it('uses "an" before vowel-initial nouns', () => {
    const a = find('p3-i-have-i-like', 'I have an apple.')!;
    expect(a.he).toBe('יש לי תפוח');
    expect(a.en).toEqual(['I', 'have', 'an', 'apple']);
    const e = find('p1-it-is-a', 'It is an egg.')!;
    expect(e.he).toBe('זאת ביצה');
  });
  it('never generates "a" before a vowel-initial word', () => {
    for (const p of c.levels.flatMap((l) => l.patterns)) {
      for (const s of sentencesFor(p, c, 3)) {
        s.en.forEach((tok, i) => {
          if (tok === 'a') expect(s.en[i + 1]).not.toMatch(/^[aeiou]/i);
        });
      }
    }
  });
  it('only uses words with level <= maxLevel', () => {
    expect(sentencesFor(pat('p2-the-noun-is-color'), c, 1)).toEqual([]);
    const ids = new Set(all('p3-i-have-i-like', 2).flatMap((s) => s.wordIds));
    expect(ids.has('apple')).toBe(false);
    expect(ids.has('cat')).toBe(true);
  });

  describe('verbs and people (levels 4-7)', () => {
    const word = (id: string) => c.levels.flatMap((l) => l.words).find((w) => w.id === id)!;
    const cases: [string, string, string][] = [
      ['p4-he-she-likes', 'The girl likes cats.', 'הילדה אוהבת חתולים'],
      ['p4-he-she-likes', 'The boy likes apples.', 'הילד אוהב תפוחים'],
      ['p5-can', 'The dog can run.', 'הכלב יכול לרוץ'],
      ['p5-can', 'The cow can swim.', 'הפרה יכולה לשחות'],
      ['p6-is-ing', 'The cat is running.', 'החתול רץ'],
      ['p6-is-ing', 'The girl is dancing.', 'הילדה רוקדת'],
      ['p7-yesterday', 'Yesterday the boy walked.', 'אתמול הילד הלך'],
      ['p7-yesterday', 'Yesterday the grandma cooked.', 'אתמול הסבתא בישלה'],
    ];
    for (const [id, text, he] of cases) {
      it(`${text} / ${he}`, () => {
        const s = find(id, text)!;
        expect(s, text).toBeDefined();
        expect(s.he).toBe(he);
      });
    }
    it('subject comes first in wordIds; en tiles carry the verb form', () => {
      const s = find('p6-is-ing', 'The girl is dancing.')!;
      expect(s.wordIds).toEqual(['girl', 'dance']);
      expect(s.en).toEqual(['The', 'girl', 'is', 'dancing']);
      const y = find('p7-yesterday', 'Yesterday the boy walked.')!;
      expect(y.en).toEqual(['Yesterday', 'the', 'boy', 'walked']);
      expect(y.wordIds).toEqual(['boy', 'walk']);
    });
    it('p7 never uses a level-5 verb (no enEd)', () => {
      const xs = all('p7-yesterday');
      expect(xs.length).toBeGreaterThan(0);
      for (const s of xs) expect(word(s.wordIds[1]).enEd, s.text).toBeTruthy();
      expect(xs.some((s) => s.wordIds.includes('run'))).toBe(false);
    });
    it('p4 never puts a person in the NOUN slot', () => {
      const xs = all('p4-he-she-likes');
      expect(xs.length).toBeGreaterThan(0);
      for (const s of xs) {
        expect(word(s.wordIds[0]).tags, s.text).toContain('person');
        expect(word(s.wordIds[1]).tags ?? [], s.text).not.toContain('person');
      }
    });
    it('p5 never uses a food noun as subject; subjects are animate', () => {
      const xs = all('p5-can');
      expect(xs.length).toBeGreaterThan(0);
      for (const s of xs) {
        expect(word(s.wordIds[0]).level, s.text).not.toBe(3);
        expect(word(s.wordIds[0]).tags, s.text).toContain('animate');
      }
      expect(xs.some((s) => s.wordIds[0] === 'apple')).toBe(false);
    });
    it('cue image is the verb image for verb sentences, the noun image otherwise', () => {
      for (const id of ['p5-can', 'p6-is-ing', 'p7-yesterday'])
        for (const s of all(id)) expect(s.cue.image, s.text).toBe(word(s.wordIds[1]).image);
      const p4 = find('p4-he-she-likes', 'The girl likes cats.')!;
      expect(p4.cue.image).toBe(word('cat').image);
      expect(p4.cue.count).toBe(3);
    });
    it('slots only fill from words at level <= maxLevel', () => {
      expect(sentencesFor(pat('p4-he-she-likes'), c, 3)).toEqual([]);
      expect(sentencesFor(pat('p7-yesterday'), c, 5)).toEqual([]);
      expect(sentencesFor(pat('p7-yesterday'), c, 6).length).toBeGreaterThan(0);
    });
    it('person-only verbs never get a non-person subject', () => {
      for (const id of ['p5-can', 'p6-is-ing', 'p7-yesterday']) {
        for (const s of all(id)) {
          const v = word(s.wordIds[1]);
          if (v.subjectTag) expect(word(s.wordIds[0]).tags, s.text).toContain(v.subjectTag);
        }
      }
      expect(find('p5-can', 'The fish can read.')).toBeUndefined();
      expect(find('p6-is-ing', 'The cat is painting.')).toBeUndefined();
      expect(find('p5-can', 'The dog can run.')).toBeDefined();
      expect(find('p5-can', 'The girl can read.')!.he).toBe('הילדה יכולה לקרוא');
      expect(find('p7-yesterday', 'Yesterday the dog waved.')).toBeDefined();
    });
  });

  describe('speaker "I" and the topic cue (fixture level 8)', () => {
    const day = (id: string, en: string, he: string, n: number, gender: 'm' | 'f' = 'm'): Word => ({
      id, en, he, pos: 'noun', gender, countable: false, tags: ['day'], image: `cal:${n}`, level: 8,
    });
    const onDay = (en: string[]): Pattern => ({
      id: 'px-on-day',
      name: 'x',
      level: 8,
      heExplain: 'x',
      templates: [{ en, he: 'ב{DAY} אני {VERB}', slots: { DAY: { pos: 'noun', tag: 'day' }, VERB: { pos: 'verb' } } }],
    });
    const fx: Content = {
      ...c,
      levels: [
        ...c.levels.filter((l) => l.level <= 7),
        {
          level: 8,
          name: 'Days',
          games: [],
          words: [day('fx-monday', 'Monday', 'יום שני', 2), day('fx-saturday', 'Saturday', 'שבת', 7, 'f')],
          patterns: [],
        },
      ],
    };
    const xs = sentencesFor(onDay(['On', '{DAY}', 'I', '{VERB}']), fx, 8);
    const get = (text: string) => xs.find((s) => s.text === text);
    it('On Monday I swim / ביום שני אני שוחה (speaker is the girl)', () => {
      expect(get('On Monday I swim.')!.he).toBe('ביום שני אני שוחה');
    });
    it('a literal "I" satisfies person-only verbs: On Saturday I read / בשבת אני קוראת', () => {
      expect(get('On Saturday I read.')!.he).toBe('בשבת אני קוראת');
    });
    it('without SUBJ or "I", person-only verbs drop out', () => {
      const ys = sentencesFor(onDay(['On', '{DAY}', 'we', '{VERB}']), fx, 8);
      expect(ys.length).toBeGreaterThan(0);
      expect(ys.some((s) => s.wordIds.includes('read'))).toBe(false);
    });
    it("cue prefers the filled word of the pattern's own level over the verb", () => {
      expect(get('On Monday I swim.')!.cue).toEqual({ image: 'cal:2' });
      expect(get('On Saturday I read.')!.cue).toEqual({ image: 'cal:7' });
    });
  });

  describe('days and long sentences (levels 8-9)', () => {
    const word = (id: string) => c.levels.flatMap((l) => l.words).find((w) => w.id === id)!;
    const cases: [string, string, string][] = [
      ['p8-on-day-i', 'On Monday I swim.', 'ביום שני אני שוחה'],
      ['p8-on-day-i', 'On Saturday I read.', 'בשבת אני קוראת'],
      ['p9-adj-subj-ing-place', 'The black dog is sleeping in the garden.', 'הכלב השחור ישן בגינה'],
      ['p9-adj-subj-ing-place', 'The white cow is eating on the farm.', 'הפרה הלבנה אוכלת בחווה'],
      ['p9-yesterday-place', 'Yesterday the cat walked in the park.', 'אתמול החתול הלך בפארק'],
      ['p9-yesterday-place', 'Yesterday the cat walked on the beach.', 'אתמול החתול הלך בחוף'],
      ['p9-adj-subj-ing-place', 'The red bird is sleeping in the forest.', 'הציפור האדומה ישנה ביער'],
    ];
    for (const [id, text, he] of cases) {
      it(`${text} / ${he}`, () => {
        const s = find(id, text)!;
        expect(s, text).toBeDefined();
        expect(s.he).toBe(he);
      });
    }
    it('p8 days only in the DAY slot; tiles keep the capital', () => {
      const xs = all('p8-on-day-i');
      expect(xs.length).toBeGreaterThan(0);
      for (const s of xs) expect(word(s.wordIds[0]).tags, s.text).toEqual(['day']);
      expect(find('p8-on-day-i', 'On Monday I swim.')!.en).toEqual(['On', 'Monday', 'I', 'swim']);
      expect(xs.some((s) => s.wordIds.includes('today'))).toBe(false);
    });
    it('{PLACE.prep} takes the place\'s own preposition', () => {
      for (const id of ['p9-adj-subj-ing-place', 'p9-yesterday-place'])
        for (const s of all(id)) {
          const place = s.wordIds.map(word).find((w) => w.tags?.includes('place'))!;
          expect(s.en.slice(-3), s.text).toEqual([place.prep, 'the', place.en]);
        }
      expect(find('p9-adj-subj-ing-place', 'The white cow is eating in the farm.')).toBeUndefined();
    });
    it('p9 never has a person subject; places fill PLACE', () => {
      for (const id of ['p9-adj-subj-ing-place', 'p9-yesterday-place']) {
        const xs = all(id);
        expect(xs.length).toBeGreaterThan(0);
        for (const s of xs) {
          const subj = word(s.wordIds[0]);
          expect(subj.tags, s.text).toContain('animate');
          if (id === 'p9-adj-subj-ing-place') expect(subj.tags, s.text).not.toContain('person');
          expect(s.wordIds.some((w) => word(w).tags?.includes('place')), s.text).toBe(true);
        }
      }
      expect(all('p9-adj-subj-ing-place').some((s) => s.text.includes('girl'))).toBe(false);
    });
    it('cue is the day card for p8 and the place image for p9', () => {
      for (const s of all('p8-on-day-i')) {
        expect(s.cue.image, s.text).toMatch(/^cal:[1-7]$/);
        expect(s.cue.image).toBe(word(s.wordIds[0]).image);
      }
      expect(find('p8-on-day-i', 'On Monday I swim.')!.cue).toEqual({ image: 'cal:2' });
      for (const id of ['p9-adj-subj-ing-place', 'p9-yesterday-place'])
        for (const s of all(id)) {
          const place = s.wordIds.map(word).find((w) => w.tags?.includes('place'))!;
          expect(s.cue, s.text).toEqual({ image: place.image });
        }
    });
  });
  it('excludeIds keep out absurd combinations', () => {
    for (const id of ['p9-adj-subj-ing-place', 'p9-yesterday-place'])
      for (const s of all(id)) for (const bad of ['swim', 'wash', 'fish']) expect(s.wordIds, s.text).not.toContain(bad);
    // no "walking in the car" / "walked in the car"
    for (const id of ['p9-adj-subj-ing-place', 'p9-yesterday-place']) for (const s of all(id)) expect(s.wordIds, s.text).not.toContain('car');
    expect(find('p8-on-day-i', 'On Sunday I wash.')).toBeUndefined();
    expect(all('p8-on-day-i').some((s) => s.wordIds.includes('wash'))).toBe(false);
    expect(find('p9-yesterday-place', 'Yesterday the dog waved in the park.')!.he).toBe('אתמול הכלב נופף לשלום בפארק');
  });
});

describe('heDef (Hebrew definite article)', () => {
  const w = (id: string) => c.levels.flatMap((l) => l.words).find((x) => x.id === id)!;
  it('doubles a single leading ו: pink → הוורוד / הוורודה; red unchanged', () => {
    expect(heDef(w('pink').he)).toBe('הוורוד');
    expect(heDef(w('pink').heF!)).toBe('הוורודה');
    expect(heDef(w('red').he)).toBe('האדום');
    expect(heDef('וו')).toBe('הוו');
  });
  it('the ה{X} template prefix uses it', () => {
    const t = { en: ['the', '{NOUN}', '{ADJ}'], he: 'ה{NOUN} ה{ADJ}', slots: { NOUN: { pos: 'noun' as const }, ADJ: { pos: 'adj' as const } } };
    expect(fillTemplate(t, { NOUN: w('cat'), ADJ: w('pink') }).he).toBe('החתול הוורוד');
    expect(fillTemplate(t, { NOUN: w('banana'), ADJ: w('pink') }).he).toBe('הבננה הוורודה');
    expect(fillTemplate(t, { NOUN: w('cat'), ADJ: w('red') }).he).toBe('החתול האדום');
  });
});

