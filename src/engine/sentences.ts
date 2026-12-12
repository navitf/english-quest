import type { Content, Pattern, SlotSpec, Template, Word } from '../content/schema';
import type { Cue } from './types';

export interface Sentence {
  patternId: string;
  templateIndex: number;
  en: string[]; // word tiles, no period
  text: string; // spoken/display form, with period
  he: string;
  cue: Cue;
  wordIds: string[];
  /** Slot names, aligned with wordIds (subject first). */
  slots: string[];
  /** The slot whose word is pictured by `cue`. */
  cueSlot: string;
}

export function pluralEn(w: Word): string {
  return w.plural ?? w.en + 's';
}

const isUncountable = (w: Word) => w.countable === false;
/** `{NOUN+s}` renders singular (en and he) for uncountables and for likesSingular nouns (pizza, cake). */
export const staysSingular = (w: Word) => isUncountable(w) || w.likesSingular === true;

/** The subject slot: `SUBJ` if the template has one, else `NOUN`. */
const subjectSlot = (names: string[]): string | undefined =>
  names.includes('SUBJ') ? 'SUBJ' : names.includes('NOUN') ? 'NOUN' : undefined;

const EN_SLOT = /^\{(\w+)(\+s|\+ing|\+ed|\.prep)?\}$/;
/** A Hebrew slot, with an optional definite article ה glued in front (applied with `heDef`). */
const HE_SLOT = /(ה)?\{(\w+)(?:(\+s)|\.(inf|past)|:([^|}]*)\|([^}]*))?\}/g;

function enForm(w: Word, suffix: string | undefined): string {
  if (suffix === '.prep') {
    if (!w.prep) throw new Error(`{.prep} on a word without prep: ${w.id}`);
    return w.prep;
  }
  if (w.pos === 'verb') {
    if (suffix === '+s') return w.enS ?? w.en;
    if (suffix === '+ing') return w.enIng ?? w.en;
    if (suffix === '+ed') return w.enEd ?? w.en;
    return w.en;
  }
  return suffix === '+s' && !staysSingular(w) ? pluralEn(w) : w.en;
}

/**
 * Renders a template. English: `{X}`, `{X+s}` (noun plural / verb enS), `{X+ing}`, `{X+ed}`, `{X.prep}` (in/on).
 * Hebrew: `{X}` (noun he; verb and adjective by the subject's gender), `{X+s}` (noun plural),
 * `{X.inf}`, `{X.past}` (by gender), `{ZE}`/`{HU}` and `{X:m-form|f-form}` keyed to gender.
 * The subject is `SUBJ`, else `NOUN`; with neither the speaker is "I", the player — a girl.
 */
/**
 * Hebrew definite article: ה + the word. A word starting with a single ו doubles it after the
 * article ("ורוד" → "הוורוד"); a word already starting with וו is unchanged ("הוו…").
 */
export const heDef = (s: string): string => 'ה' + (s[0] === 'ו' && s[1] !== 'ו' ? 'ו' + s : s);

export function fillTemplate(
  t: Template,
  fill: Record<string, Word>,
): { en: string[]; he: string } {
  const subjName = subjectSlot(Object.keys(fill));
  const subject = subjName ? fill[subjName] : undefined;
  const feminine = subject ? subject.gender === 'f' : true;
  const en = t.en.map((tok, i) => {
    const m = EN_SLOT.exec(tok);
    if (!m) {
      const next = EN_SLOT.exec(t.en[i + 1] ?? '');
      if (tok === 'a' && next && /^[aeiou]/i.test(enForm(fill[next[1]], next[2]))) return 'an';
      return tok;
    }
    return enForm(fill[m[1]], m[2]);
  });
  const he = t.he.replace(
    HE_SLOT,
    (_, art: string | undefined, name: string, plus?: string, form?: string, mForm?: string, fForm?: string) => {
      const v = slotHe(name, plus, form, mForm, fForm);
      return art ? heDef(v) : v;
    },
  );
  return { en, he };

  function slotHe(name: string, plus?: string, form?: string, mForm?: string, fForm?: string): string {
    if (mForm !== undefined) {
      const w = fill[name];
      const f = w?.gender ? w.gender === 'f' : feminine;
      return f ? fForm! : mForm;
    }
    if (name === 'ZE') return feminine ? 'זאת' : 'זה';
    if (name === 'HU') return feminine ? 'היא' : 'הוא';
    const w = fill[name];
    if (w.pos === 'verb') {
      if (form === 'inf') return w.heInf ?? w.he;
      if (form === 'past') return (feminine ? w.hePastF : w.hePast) ?? w.he;
      return feminine ? (w.heF ?? w.he) : w.he;
    }
    if (w.pos === 'adj') return feminine ? (w.heF ?? w.he) : w.he;
    return plus && !staysSingular(w) ? (w.hePlural ?? w.he) : w.he;
  }
}

const hasTag = (w: Word, tag: string) => w.tags?.includes(tag) === true;

/** Words that may fill a slot: pos, countable, tag, excludeTag, requires, excludeIds. */
export function fitsSlot(w: Word, slot: SlotSpec): boolean {
  if (w.pos !== slot.pos) return false;
  if (slot.countable === true && isUncountable(w)) return false;
  if (slot.tag !== undefined && !hasTag(w, slot.tag)) return false;
  if (slot.excludeTag !== undefined && hasTag(w, slot.excludeTag)) return false;
  if (slot.requires === 'enEd' && !w.enEd) return false;
  if (slot.excludeIds?.includes(w.id)) return false;
  return true;
}

export function sentencesFor(pattern: Pattern, content: Content, maxLevel: number): Sentence[] {
  const words = content.levels.flatMap((l) => l.words).filter((w) => w.level <= maxLevel);
  const out: Sentence[] = [];
  pattern.templates.forEach((t, templateIndex) => {
    const subj = subjectSlot(Object.keys(t.slots));
    // subject first, so wordIds lists it first
    const names = Object.keys(t.slots).sort((a, b) => Number(b === subj) - Number(a === subj));
    const pools = names.map((n) => words.filter((w) => fitsSlot(w, t.slots[n])));
    const nounPlural = t.en.includes('{NOUN+s}');
    // No SUBJ slot but a literal "I": the speaker (a person) is the subject ("On Monday I read").
    const speakerIsI = subj === undefined && t.en.includes('I');
    const combos = (i: number, acc: Word[]): Word[][] =>
      i === pools.length ? [acc] : pools[i].flatMap((w) => combos(i + 1, [...acc, w]));
    for (const combo of combos(0, [])) {
      const fill: Record<string, Word> = {};
      names.forEach((n, i) => (fill[n] = combo[i]));
      // "The fish can read": a verb with subjectTag needs a subject carrying that tag
      const subject = subj ? fill[subj] : undefined;
      const subjectOk = (tag: string) => (subject ? hasTag(subject, tag) : speakerIsI && tag === 'person');
      if (combo.some((w) => w.subjectTag !== undefined && !subjectOk(w.subjectTag))) continue;
      const { en, he } = fillTemplate(t, fill);
      const noun = fill['NOUN'];
      const adj = fill['ADJ'];
      const verb = combo.find((w) => w.pos === 'verb');
      // The topic's own word (a non-subject noun or verb of the pattern's level), else the verb, else the noun.
      const own = names.find((n) => n !== 'SUBJ' && fill[n].pos !== 'adj' && fill[n].level === pattern.level);
      const cueWord = own ? fill[own] : (verb ?? noun ?? combo[0]);
      const cue: Cue = { image: cueWord.image };
      if (!verb && cueWord === noun) {
        if (adj) cue.tint = adj.image.replace(/^swatch:/, '');
        if (nounPlural && noun && !staysSingular(noun)) cue.count = 3;
      }
      out.push({
        patternId: pattern.id,
        templateIndex,
        en,
        text: en.join(' ') + '.',
        he,
        cue,
        wordIds: combo.map((w) => w.id),
        slots: names,
        cueSlot: names[combo.indexOf(cueWord)],
      });
    }
  });
  return out;
}
