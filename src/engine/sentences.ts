import type { Content, Pattern, Template, Word } from '../content/schema';
import type { Cue } from './types';

export interface Sentence {
  patternId: string;
  templateIndex: number;
  en: string[]; // word tiles, no period
  text: string; // spoken/display form, with period
  he: string;
  cue: Cue;
  wordIds: string[];
}

export function pluralEn(w: Word): string {
  return w.plural ?? w.en + 's';
}

const isUncountable = (w: Word) => w.countable === false;
/** `{NOUN+s}` renders singular (en and he) for uncountables and for likesSingular nouns (pizza, cake). */
const staysSingular = (w: Word) => isUncountable(w) || w.likesSingular === true;

export function fillTemplate(
  t: Template,
  fill: Record<string, Word>,
): { en: string[]; he: string } {
  const noun = fill['NOUN'];
  const feminine = noun?.gender === 'f';
  const en = t.en.map((tok, i) => {
    const m = /^\{(\w+)(\+s)?\}$/.exec(tok);
    if (!m) {
      const next = /^\{(\w+)(?:\+s)?\}$/.exec(t.en[i + 1] ?? '');
      if (tok === 'a' && next?.[1] === 'NOUN' && /^[aeiou]/i.test(fill['NOUN']?.en ?? '')) return 'an';
      return tok;
    }
    const w = fill[m[1]];
    return m[2] && !staysSingular(w) ? pluralEn(w) : w.en;
  });
  const he = t.he.replace(/\{(\w+)(\+s)?\}/g, (_, name: string, plus?: string) => {
    if (name === 'ZE') return feminine ? 'זאת' : 'זה';
    if (name === 'HU') return feminine ? 'היא' : 'הוא';
    const w = fill[name];
    if (name === 'ADJ') return feminine ? (w.heF ?? w.he) : w.he;
    return plus && !staysSingular(w) ? (w.hePlural ?? w.he) : w.he;
  });
  return { en, he };
}

export function sentencesFor(pattern: Pattern, content: Content, maxLevel: number): Sentence[] {
  const words = content.levels.flatMap((l) => l.words).filter((w) => w.level <= maxLevel);
  const out: Sentence[] = [];
  pattern.templates.forEach((t, templateIndex) => {
    const names = Object.keys(t.slots);
    const pools = names.map((n) => {
      const slot = t.slots[n];
      return words.filter(
        (w) => w.pos === slot.pos && !(slot.countable === true && isUncountable(w)),
      );
    });
    const plural = t.en.some((tok) => tok.includes('+s'));
    const combos = (i: number, acc: Word[]): Word[][] =>
      i === pools.length ? [acc] : pools[i].flatMap((w) => combos(i + 1, [...acc, w]));
    for (const combo of combos(0, [])) {
      const fill: Record<string, Word> = {};
      names.forEach((n, i) => (fill[n] = combo[i]));
      const { en, he } = fillTemplate(t, fill);
      const noun = fill['NOUN'];
      const adj = fill['ADJ'];
      const cue: Cue = { image: noun?.image ?? combo[0].image };
      if (adj) cue.tint = adj.image.replace(/^swatch:/, '');
      if (plural && noun && !staysSingular(noun)) cue.count = 3;
      out.push({
        patternId: pattern.id,
        templateIndex,
        en,
        text: en.join(' ') + '.',
        he,
        cue,
        wordIds: combo.map((w) => w.id),
      });
    }
  });
  return out;
}
