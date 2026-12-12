import type { Content, Pattern, Word } from '../content/schema';
import type { Task } from '../games/types';
import { shuffle } from './rng';
import type { Slot } from './scheduler';
import { fitsSlot, heDef, sentencesFor, type Sentence } from './sentences';
import type { Cue } from './types';
import { feedable, tintable } from './word-rules';

type Rnd = () => number;

const allWords = (content: Content): Word[] => content.levels.flatMap((l) => l.words);

function findWord(content: Content, id: string): Word {
  const w = allWords(content).find((x) => x.id === id);
  if (!w) throw new Error(`Unknown word id: ${id}`);
  return w;
}

/** How a word is glossed on its own in Hebrew: verbs by their infinitive ("run" = "לרוץ"). */
export const wordGloss = (w: Word): string => (w.pos === 'verb' ? (w.heInf ?? w.he) : w.he);


const choiceCount = (mode: number) => (mode === 0 ? 3 : 4);
const tintOf = (adj: Word) => adj.image.replace(/^swatch:/, '');
/** Swatches too pale to read as a tinted silhouette on the light card. */
const UNTINTABLE = new Set(['swatch:#f8f8f8']);

/** Distractors: same pos, same level first, then lower levels. Never the answer. */
function distractorsFor(word: Word, content: Content, n: number, rnd: Rnd): Word[] {
  const others = allWords(content).filter(
    (w) => w.id !== word.id && w.pos === word.pos && w.level <= word.level,
  );
  const same = shuffle(others.filter((w) => w.level === word.level), rnd);
  const lower = shuffle(others.filter((w) => w.level !== word.level), rnd);
  return [...same, ...lower].slice(0, n);
}

function wordChoices(word: Word, slot: Slot, content: Content, rnd: Rnd): { words: Word[]; answer: number } {
  const words = shuffle([word, ...distractorsFor(word, content, choiceCount(slot.mode) - 1, rnd)], rnd);
  return { words, answer: words.findIndex((w) => w.id === word.id) };
}

function pictureMatch(slot: Slot, content: Content, rnd: Rnd): Task {
  const word = findWord(content, slot.itemId);
  const { words, answer } = wordChoices(word, slot, content, rnd);
  return {
    game: 'picture-match',
    itemId: slot.itemId,
    word,
    choices: words.map((w): Cue => ({ image: w.image })),
    answer,
    speak: word.en,
    he: wordGloss(word),
  };
}

function wordMatch(slot: Slot, content: Content, rnd: Rnd, audioAvailable: boolean): Task {
  const word = findWord(content, slot.itemId);
  const { words, answer } = wordChoices(word, slot, content, rnd);
  return {
    game: 'word-match',
    itemId: slot.itemId,
    word,
    cue: { image: word.image },
    choices: words.map((w) => w.en),
    answer,
    speak: word.en,
    he: wordGloss(word),
    // Mode C hides the picture and relies on audio; without audio the picture stays.
    showPicture: slot.mode < 2 || !audioAvailable,
  };
}

function hearAndTapAdjective(slot: Slot, adj: Word, content: Content, rnd: Rnd): Task {
  const others = distractorsFor(adj, content, choiceCount(slot.mode), rnd);
  const objects = shuffle(
    [adj, ...others].map((w) => ({ cue: { image: w.image } as Cue, correct: w.id === adj.id })),
    rnd,
  );
  const sentence = `Tap the ${adj.en} one.`;
  return {
    game: 'hear-and-tap',
    itemId: slot.itemId,
    sentence,
    objects,
    speak: sentence,
    he: 'הקישי על ' + heDef(adj.he),
  };
}

function hearAndTapNoun(slot: Slot, noun: Word, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const words = allWords(content);
  const nouns = words.filter((w) => w.pos === 'noun' && w.level <= Math.max(noun.level, 1));
  const adjs = words.filter(
    (w) => w.pos === 'adj' && w.level <= 2 && seen.has(w.id) && !UNTINTABLE.has(w.image),
  );
  const nDistract = slot.mode === 0 ? 3 : 4;

  if (noun.level >= 2 && adjs.length > 0 && tintable(noun)) {
    const adj = adjs[Math.floor(rnd() * adjs.length)];
    const pairs: { n: Word; a: Word }[] = [];
    for (const n of nouns.filter(tintable)) for (const a of adjs) if (n.id !== noun.id || a.id !== adj.id) pairs.push({ n, a });
    const picked = shuffle(pairs, rnd).slice(0, nDistract);
    const objects = shuffle(
      [
        { cue: { image: noun.image, tint: tintOf(adj) } as Cue, correct: true },
        ...picked.map(({ n, a }) => ({ cue: { image: n.image, tint: tintOf(a) } as Cue, correct: false })),
      ],
      rnd,
    );
    const adjHe = noun.gender === 'f' ? (adj.heF ?? adj.he) : adj.he;
    const sentence = `Tap the ${adj.en} ${noun.en}.`;
    return {
      game: 'hear-and-tap',
      itemId: slot.itemId,
      sentence,
      objects,
      speak: sentence,
      he: `הקישי על ${heDef(noun.he)} ${heDef(adjHe)}`,
    };
  }

  const others = shuffle(nouns.filter((n) => n.id !== noun.id), rnd).slice(0, nDistract);
  const objects = shuffle(
    [noun, ...others].map((n) => ({ cue: { image: n.image } as Cue, correct: n.id === noun.id })),
    rnd,
  );
  const sentence = `Tap the ${noun.en}.`;
  return {
    game: 'hear-and-tap',
    itemId: slot.itemId,
    sentence,
    objects,
    speak: sentence,
    he: `הקישי על ${heDef(noun.he)}`,
  };
}

/** "Find running!": the verb's action picture among other verbs' pictures. */
function hearAndTapVerb(slot: Slot, verb: Word, content: Content, rnd: Rnd): Task {
  const others = distractorsFor(verb, content, slot.mode === 0 ? 3 : 4, rnd);
  const objects = shuffle(
    [verb, ...others].map((w) => ({ cue: { image: w.image } as Cue, correct: w.id === verb.id })),
    rnd,
  );
  const sentence = `Find ${verb.enIng ?? verb.en}!`;
  return {
    game: 'hear-and-tap',
    itemId: slot.itemId,
    sentence,
    objects,
    speak: sentence,
    he: `מצאי: ${wordGloss(verb)}`,
  };
}

/** Days and times of day take no article: "Find Monday!", "Find today!" ("Tap the today" is not English). */
const isDayOrTime = (w: Word) => w.tags?.some((t) => t === 'day' || t === 'time') === true;

/** "Find Monday!": the day's calendar card (or the time's picture) among other days' and times' pictures. */
function hearAndTapDay(slot: Slot, day: Word, content: Content, rnd: Rnd): Task {
  // Same kind first (days among days), then the other kind to fill (only 3 times of day exist).
  const kind = (w: Word) => (w.tags?.includes('day') ? 'day' : 'time');
  const pool = allWords(content).filter((w) => w.id !== day.id && isDayOrTime(w));
  const others = [
    ...shuffle(pool.filter((w) => kind(w) === kind(day)), rnd),
    ...shuffle(pool.filter((w) => kind(w) !== kind(day)), rnd),
  ].slice(0, slot.mode === 0 ? 3 : 4);
  const objects = shuffle(
    [day, ...others].map((w) => ({ cue: { image: w.image } as Cue, correct: w.id === day.id })),
    rnd,
  );
  const sentence = `Find ${day.en}!`;
  return {
    game: 'hear-and-tap',
    itemId: slot.itemId,
    sentence,
    objects,
    speak: sentence,
    he: `מצאי: ${day.he}`,
  };
}

function hearAndTap(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const word = findWord(content, slot.itemId);
  if (word.pos === 'verb') return hearAndTapVerb(slot, word, content, rnd);
  if (isDayOrTime(word)) return hearAndTapDay(slot, word, content, rnd);
  return word.pos === 'adj' ? hearAndTapAdjective(slot, word, content, rnd) : hearAndTapNoun(slot, word, content, seen, rnd);
}

/**
 * A pattern's sentences and one picked at random, preferring sentences whose words are all seen.
 * `ok` narrows the pick (not `all`) when any sentence passes it.
 */
function pickSentence(
  slot: Slot,
  content: Content,
  seen: Set<string>,
  rnd: Rnd,
  ok: (s: Sentence) => boolean = () => true,
): { pattern: Pattern; all: Sentence[]; sentence: Sentence } {
  const pattern = content.levels.flatMap((l) => l.patterns).find((p) => p.id === slot.itemId);
  if (!pattern) throw new Error(`Unknown pattern id: ${slot.itemId}`);
  const all = sentencesFor(pattern, content, pattern.level);
  if (all.length === 0) throw new Error(`No sentences for pattern: ${slot.itemId}`);
  const okOnes = all.filter(ok);
  const base = okOnes.length > 0 ? okOnes : all;
  const seenOnes = base.filter((s) => s.wordIds.every((id) => seen.has(id)));
  const pool = seenOnes.length > 0 ? seenOnes : base;
  return { pattern, all, sentence: pool[Math.floor(rnd() * pool.length)] };
}

/** The word id filling slot `name` in `s` (undefined when the template has no such slot). */
const wordAt = (s: Sentence, name: string): string | undefined => {
  const i = s.slots.indexOf(name);
  return i < 0 ? undefined : s.wordIds[i];
};

function buildSentence(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const { sentence } = pickSentence(slot, content, seen, rnd);
  const inOrder = (t: string[]) => t.every((x, i) => x === sentence.en[i]);
  let tiles = shuffle(sentence.en, rnd);
  if (sentence.en.length > 1) {
    // Distinct token sets (e.g. "a a") can never differ; cap attempts then rotate.
    for (let i = 0; i < 50 && inOrder(tiles); i++) tiles = shuffle(sentence.en, rnd);
    if (inOrder(tiles) && new Set(sentence.en).size > 1) tiles = [...sentence.en.slice(1), sentence.en[0]];
  }
  return { game: 'build-sentence', itemId: slot.itemId, sentence, tiles, speak: sentence.text, he: sentence.he };
}

/** Which slot a sentence-pick distractor changes: VERB, then SUBJ, then ADJ, then any other. */
const SLOT_RANK = ['VERB', 'SUBJ', 'ADJ'];
const slotRank = (name: string) => {
  const i = SLOT_RANK.indexOf(name);
  return i < 0 ? SLOT_RANK.length : i;
};

/**
 * "Listen and pick": the spoken sentence among two distractors from the same template, each
 * changing exactly one slot. The pictured word's slot (`cueSlot`) never changes while another slot
 * exists, so the picture cannot give the answer away; among the others VERB, then SUBJ, then ADJ,
 * then the rest. Distractors with all-seen words come first; others fill in when needed.
 */
function sentencePick(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const { all, sentence: picked0 } = pickSentence(slot, content, seen, rnd);
  // No tint: a tinted picture ("The cat is red") would show the answer.
  const sentence: Sentence = { ...picked0, cue: { image: picked0.cue.image, ...(picked0.cue.count ? { count: picked0.cue.count } : {}) } };
  const cueAt = sentence.slots.indexOf(sentence.cueSlot);
  const order = sentence.slots
    .map((name, k) => ({ name, k }))
    .sort((a, b) => Number(a.k === cueAt) - Number(b.k === cueAt) || slotRank(a.name) - slotRank(b.name))
    .map((x) => x.k);
  const diffs = (s: Sentence) => s.wordIds.flatMap((id, k) => (id === sentence.wordIds[k] ? [] : [k]));
  const same = all.filter((s) => s.templateIndex === sentence.templateIndex && s.text !== sentence.text);
  const oneOff = same.filter((s) => diffs(s).length === 1);
  const seenFirst = (xs: Sentence[]) => {
    const ys = shuffle(xs, rnd);
    return [...ys.filter((s) => s.wordIds.every((id) => seen.has(id))), ...ys.filter((s) => !s.wordIds.every((id) => seen.has(id)))];
  };
  const tiers = [
    ...order.map((k) => seenFirst(oneOff.filter((s) => diffs(s)[0] === k))),
    // last resorts: several slots changed, keeping the pictured word first
    seenFirst(same.filter((s) => diffs(s).length > 1 && !diffs(s).includes(cueAt))),
    seenFirst(same.filter((s) => diffs(s).length > 1 && diffs(s).includes(cueAt))),
  ];
  const picked: string[] = [];
  for (const s of tiers.flat()) {
    if (picked.length === 2) break;
    if (!picked.includes(s.text)) picked.push(s.text);
  }
  const choices = shuffle([sentence.text, ...picked], rnd);
  return {
    game: 'sentence-pick',
    itemId: slot.itemId,
    sentence,
    choices,
    answer: choices.indexOf(sentence.text),
    speak: sentence.text,
    he: sentence.he,
    mode: slot.mode,
  };
}

function hangman(slot: Slot, content: Content): Task {
  const id = slot.itemId.replace(/^spell:/, '');
  const word = findWord(content, id);
  return {
    game: 'balloon-hangman',
    itemId: slot.itemId,
    word,
    cue: { image: word.image },
    maxMisses: 6,
    he: wordGloss(word),
  };
}

/**
 * The word's letters (lowercase: "Monday" is spelled m-o-n-d-a-y) jumbled in the bag: never in
 * spelling order (rotate when every shuffle collides).
 */
function unscramble(slot: Slot, content: Content, rnd: Rnd): Task {
  const word = findWord(content, slot.itemId.replace(/^spell:/, ''));
  const en = word.en.toLowerCase();
  const chars = en.split('');
  const inOrder = (t: string[]) => t.join('') === en;
  let letters = shuffle(chars, rnd);
  for (let i = 0; i < 50 && inOrder(letters); i++) letters = shuffle(chars, rnd);
  if (inOrder(letters)) letters = [...chars.slice(1), chars[0]];
  return { game: 'unscramble', itemId: slot.itemId, word, cue: { image: word.image }, letters, he: wordGloss(word) };
}


/** Shuffled; words she has seen first, then the rest (filler only — never a correct answer). */
function seenFirst(ws: Word[], seen: Set<string>, rnd: Rnd): Word[] {
  const xs = shuffle(ws, rnd);
  return [...xs.filter((w) => seen.has(w.id)), ...xs.filter((w) => !seen.has(w.id))];
}

/** Filler words for `word`: passing `keep`, level <= the word's; seen first, same level before lower. */
function fillers(word: Word, content: Content, seen: Set<string>, rnd: Rnd, keep: (w: Word) => boolean): Word[] {
  const pool = allWords(content).filter((w) => w.id !== word.id && w.image !== word.image && w.level <= word.level && keep(w));
  const ordered = seenFirst(pool, seen, rnd);
  const rank = (w: Word) => (seen.has(w.id) ? 0 : 2) + (w.level === word.level ? 0 : 1);
  return ordered.map((w, i) => ({ w, i })).sort((a, b) => rank(a.w) - rank(b.w) || a.i - b.i).map((x) => x.w);
}

const FEED_ITEMS = 4;

/**
 * "Feed the companion": "I want the red apple!" (spoken only). Food nouns only. With a seen colour,
 * one wrong item is the same food in another seen colour (so the colour matters) and two are other
 * foods; without one, three other foods.
 */
function feed(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const noun = findWord(content, slot.itemId);
  const adjs = allWords(content).filter((w) => w.pos === 'adj' && w.level <= 2 && seen.has(w.id) && !UNTINTABLE.has(w.image));
  const nOthers = FEED_ITEMS - 1;
  const pick = (xs: Word[]) => xs[Math.floor(rnd() * xs.length)];

  if (adjs.length >= 2 && tintable(noun)) {
    const adj = pick(adjs);
    const otherColour = pick(adjs.filter((a) => a.id !== adj.id));
    const foods = fillers(noun, content, seen, rnd, (w) => feedable(w) && tintable(w)).slice(0, nOthers - 1);
    const items = shuffle(
      [
        { cue: { image: noun.image, tint: tintOf(adj) } as Cue, correct: true },
        { cue: { image: noun.image, tint: tintOf(otherColour) } as Cue, correct: false },
        ...foods.map((n) => ({ cue: { image: n.image, tint: tintOf(pick(adjs)) } as Cue, correct: false })),
      ],
      rnd,
    );
    const adjHe = noun.gender === 'f' ? (adj.heF ?? adj.he) : adj.he;
    const phrase = `The ${adj.en} ${noun.en}!`;
    return {
      game: 'feed',
      itemId: slot.itemId,
      word: noun,
      items,
      speak: `I want the ${adj.en} ${noun.en}!`,
      yes: `Yum! ${phrase}`,
      answerText: phrase,
      he: `אני רוצה את ${heDef(noun.he)} ${heDef(adjHe)}!`,
    };
  }

  const others = fillers(noun, content, seen, rnd, feedable).slice(0, nOthers);
  const items = shuffle(
    [noun, ...others].map((w) => ({ cue: { image: w.image } as Cue, correct: w.id === noun.id })),
    rnd,
  );
  const phrase = `The ${noun.en}!`;
  return {
    game: 'feed',
    itemId: slot.itemId,
    word: noun,
    items,
    speak: `I want the ${noun.en}!`,
    yes: `Yum! ${phrase}`,
    answerText: phrase,
    he: `אני רוצה את ${heDef(noun.he)}!`,
  };
}

/**
 * Memory pairs: the word plus other SEEN words of its level or lower (same level first), 3 pairs
 * (4 in mode 2; fewer only when she has not seen enough words). Each word gives a picture card and
 * a word card; pictures and spellings are all different.
 */
function memory(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const word = findWord(content, slot.itemId);
  const nPairs = slot.mode === 2 ? 4 : 3;
  const picked: Word[] = [word];
  for (const w of fillers(word, content, seen, rnd, (x) => seen.has(x.id))) {
    if (picked.length === nPairs) break;
    if (picked.some((p) => p.image === w.image || p.en.toLowerCase() === w.en.toLowerCase())) continue;
    picked.push(w);
  }
  const cards = shuffle(
    picked.flatMap((w) =>
      (['picture', 'word'] as const).map((face) => ({ wordId: w.id, en: w.en, face, cue: { image: w.image } as Cue })),
    ),
    rnd,
  );
  return { game: 'memory', itemId: slot.itemId, word, cards, speak: word.en, he: wordGloss(word) };
}

/** "Spell the sound": the word is only heard; a small picture helps in modes 0-1. */
function typeWord(slot: Slot, content: Content): Task {
  const word = findWord(content, slot.itemId.replace(/^spell:/, ''));
  return { game: 'type-word', itemId: slot.itemId, word, cue: { image: word.image }, showPicture: slot.mode < 2, he: wordGloss(word) };
}

/** Spoken sequence length by mode (Simon the parrot), and how many pictures she picks from. */
const PARROT_LEN = [2, 3, 4] as const;
const PARROT_PICTURES = 6;

/**
 * "Simon the parrot": the target and other SEEN words of its level or the levels it mixes with,
 * spoken in a shuffled order; six pictures (the spoken ones + fillers, seen and nearby first).
 * With too few seen words the sequence is shorter rather than using an unseen word.
 */
function parrot(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const word = findWord(content, slot.itemId);
  const lvl = content.levels.find((l) => l.level === word.level);
  const near = new Set([word.level, ...(lvl?.mixWith ?? [])]);
  const rank = (w: Word) => (seen.has(w.id) ? 0 : 3) + (w.level === word.level ? 0 : near.has(w.level) ? 1 : 2);
  const ordered = shuffle(allWords(content).filter((w) => w.id !== word.id), rnd)
    .map((w, i) => ({ w, i }))
    .sort((a, b) => rank(a.w) - rank(b.w) || a.i - b.i)
    .map((x) => x.w);
  const picked: Word[] = [word];
  for (const w of ordered) {
    if (picked.length === PARROT_PICTURES) break;
    if (picked.some((p) => p.image === w.image || p.en.toLowerCase() === w.en.toLowerCase())) continue;
    picked.push(w);
  }
  const spoken = picked.slice(1).filter((w) => seen.has(w.id) && near.has(w.level)).slice(0, PARROT_LEN[slot.mode] - 1);
  const sequence = shuffle([word, ...spoken], rnd);
  return {
    game: 'parrot',
    itemId: slot.itemId,
    word,
    sequence: sequence.map((w) => ({ id: w.id, en: w.en })),
    pictures: shuffle(picked, rnd).map((w) => ({ id: w.id, cue: { image: w.image } })),
    he: sequence.map(wordGloss).join(', '),
  };
}

const POTION_BOTTLES = 3;
/** A template token that is a slot shelf: `{X}`, `{X+s}`, `{X+ing}`, `{X+ed}` (not `{X.prep}`, shown as a label). */
const SHELF_TOKEN = /^\{(\w+)(?:\+s|\+ing|\+ed)?\}$/;

/**
 * "Potion mixing": one shelf per slot in template order, each with the sentence's word and two
 * distractors that fit the slot (seen first, distinct pictures); literal tokens become labels.
 */
function potion(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const { pattern, sentence } = pickSentence(slot, content, seen, rnd);
  const tpl = pattern.templates[sentence.templateIndex];
  const pool = allWords(content).filter((w) => w.level <= pattern.level);
  const parts: ({ label: string } | { shelf: number })[] = [];
  const shelves: { slot: string; bottles: { wordId: string; cue: Cue; correct: boolean }[] }[] = [];
  tpl.en.forEach((tok, i) => {
    const m = SHELF_TOKEN.exec(tok);
    if (!m) {
      parts.push({ label: sentence.en[i] });
      return;
    }
    const name = m[1];
    const w = findWord(content, wordAt(sentence, name)!);
    const bottles: Word[] = [w];
    for (const x of seenFirst(pool.filter((x) => x.id !== w.id && fitsSlot(x, tpl.slots[name])), seen, rnd)) {
      if (bottles.length === POTION_BOTTLES) break;
      if (bottles.some((b) => b.image === x.image || b.en.toLowerCase() === x.en.toLowerCase())) continue;
      bottles.push(x);
    }
    parts.push({ shelf: shelves.length });
    shelves.push({
      slot: name,
      bottles: shuffle(bottles, rnd).map((b) => ({ wordId: b.id, cue: { image: b.image }, correct: b.id === w.id })),
    });
  });
  return {
    game: 'potion',
    itemId: slot.itemId,
    sentence,
    parts,
    shelves,
    speak: sentence.text,
    he: sentence.he,
    showText: slot.mode === 0,
  };
}

const SUSPECTS = 6;

/**
 * "Detective": six suspects, each the subject's picture (tinted by ADJ) with a verb badge and a
 * place badge when the template has PLACE. One matches the sentence; the others differ in at least
 * one slot (one-slot changes first, seen words first) and no two look the same. Untintable
 * adjectives (white) are never used: the tint could not be told apart.
 */
function detective(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const tintOk = (s: Sentence) => {
    const adj = wordAt(s, 'ADJ');
    return adj === undefined || !UNTINTABLE.has(findWord(content, adj).image);
  };
  const { all, sentence } = pickSentence(slot, content, seen, rnd, tintOk);
  const img = (id: string | undefined) => (id === undefined ? undefined : findWord(content, id).image);
  const cueOf = (s: Sentence): Cue => {
    const adj = img(wordAt(s, 'ADJ'));
    const place = img(wordAt(s, 'PLACE'));
    return {
      image: img(wordAt(s, 'SUBJ'))!,
      ...(adj ? { tint: tintOf({ image: adj } as Word) } : {}),
      badges: [img(wordAt(s, 'VERB'))!, ...(place ? [place] : [])],
    };
  };
  const key = (cue: Cue) => `${cue.image}|${cue.tint ?? ''}|${(cue.badges ?? []).join(',')}`;
  const diffs = (s: Sentence) => s.wordIds.filter((id, k) => id !== sentence.wordIds[k]).length;
  const allSeen = (s: Sentence) => s.wordIds.every((id) => seen.has(id));
  const rank = (s: Sentence) => (diffs(s) === 1 ? 0 : 2) + (allSeen(s) ? 0 : 1);
  const others = shuffle(
    all.filter((s) => s.templateIndex === sentence.templateIndex && tintOk(s)),
    rnd,
  )
    .map((s, i) => ({ s, i }))
    .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
    .map((x) => x.s);
  const right = cueOf(sentence);
  const keys = new Set([key(right)]);
  const wrong: Cue[] = [];
  for (const s of others) {
    if (wrong.length === SUSPECTS - 1) break;
    const cue = cueOf(s);
    if (keys.has(key(cue))) continue;
    keys.add(key(cue));
    wrong.push(cue);
  }
  const suspects = shuffle([{ cue: right, correct: true }, ...wrong.map((cue) => ({ cue, correct: false }))], rnd);
  return {
    game: 'detective',
    itemId: slot.itemId,
    sentence,
    suspects,
    speak: sentence.text,
    he: sentence.he,
    showText: slot.mode === 0,
  };
}

/**
 * "Story stepping stones": the item's sentence plus two more of the same template and subject, each
 * a different verb/place picture (different verbs first, seen words first), in a shuffled story
 * order; the sentence tiles never start in order. Only subjects with at least three such pictures
 * are used (in p7 animals only "walked" and "waved", so its stories are about people).
 */
function stones(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const scene = (s: Sentence) => `${wordAt(s, 'VERB')}|${wordAt(s, 'PLACE') ?? ''}`;
  const pattern = content.levels.flatMap((l) => l.patterns).find((p) => p.id === slot.itemId);
  const scenesBySubject = new Map<string, Set<string>>();
  for (const s of pattern ? sentencesFor(pattern, content, pattern.level) : []) {
    const k = `${s.templateIndex}|${wordAt(s, 'SUBJ')}`;
    if (!scenesBySubject.has(k)) scenesBySubject.set(k, new Set());
    scenesBySubject.get(k)!.add(scene(s));
  }
  const storyable = (s: Sentence) => (scenesBySubject.get(`${s.templateIndex}|${wordAt(s, 'SUBJ')}`)?.size ?? 0) >= 3;
  const { all, sentence } = pickSentence(slot, content, seen, rnd, storyable);
  const subjId = wordAt(sentence, 'SUBJ')!;
  const mates = all.filter((s) => s.templateIndex === sentence.templateIndex && wordAt(s, 'SUBJ') === subjId);
  const allSeen = (s: Sentence) => s.wordIds.every((id) => seen.has(id));
  const ordered = shuffle(mates, rnd);
  const candidates = [...ordered.filter(allSeen), ...ordered.filter((x) => !allSeen(x))];
  const picked: Sentence[] = [sentence];
  const passes: ((s: Sentence) => boolean)[] = [
    (s) => !picked.some((p) => wordAt(p, 'VERB') === wordAt(s, 'VERB')),
    (s) => !picked.some((p) => scene(p) === scene(s)),
  ];
  for (const fresh of passes)
    for (const s of candidates) {
      if (picked.length === 3) break;
      if (fresh(s)) picked.push(s);
    }
  const story = shuffle(picked, rnd);
  const pictures = story.map((s): Cue => {
    const verb = findWord(content, wordAt(s, 'VERB')!);
    const place = wordAt(s, 'PLACE');
    return place ? { image: verb.image, badges: [findWord(content, place).image] } : { image: verb.image };
  });
  const texts = story.map((s) => s.text);
  const inOrder = (t: string[]) => t.every((x, i) => x === texts[i]);
  let tiles = shuffle(texts, rnd);
  for (let i = 0; i < 20 && inOrder(tiles); i++) tiles = shuffle(texts, rnd);
  if (inOrder(tiles)) tiles = [...texts.slice(1), texts[0]];
  const subj = findWord(content, subjId);
  return {
    game: 'stones',
    itemId: slot.itemId,
    story,
    pictures,
    tiles,
    speak: `What did the ${subj.en} do yesterday?`,
    he: `מה ${subj.gender === 'f' ? 'עשתה' : 'עשה'} ${heDef(subj.he)} אתמול?`,
  };
}

const calDay = (w: Word) => Number(w.image.replace(/^cal:/, ''));

/**
 * "Day planner": "On Tuesday I swim." (the day pattern, a seen verb when any), the verb's picture
 * and all seven calendar cards (the answer space, even days not yet seen).
 */
function planner(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const day = findWord(content, slot.itemId);
  const pattern = content.levels
    .flatMap((l) => l.patterns)
    .find((p) => p.templates.some((t) => Object.values(t.slots).some((sp) => sp.tag === 'day')));
  if (!pattern) throw new Error('No day pattern for planner');
  const all = sentencesFor(pattern, content, pattern.level).filter((s) => wordAt(s, 'VERB') !== undefined && s.wordIds.includes(day.id));
  if (all.length === 0) throw new Error(`No day sentence for: ${day.id}`);
  const seenVerb = all.filter((s) => seen.has(wordAt(s, 'VERB')!));
  const pool = seenVerb.length > 0 ? seenVerb : all;
  const sentence = pool[Math.floor(rnd() * pool.length)];
  const verb = findWord(content, wordAt(sentence, 'VERB')!);
  const days = allWords(content)
    .filter((w) => w.tags?.includes('day'))
    .sort((a, b) => calDay(a) - calDay(b))
    .map((w) => ({ wordId: w.id, cue: { image: w.image } as Cue, correct: w.id === day.id }));
  return {
    game: 'planner',
    itemId: slot.itemId,
    word: day,
    sentence,
    cue: { image: verb.image },
    days,
    speak: sentence.text,
    he: sentence.he,
    showText: slot.mode === 0,
  };
}

export function buildTask(
  slot: Slot,
  content: Content,
  seen: Set<string>,
  rnd: () => number,
  audioAvailable: boolean,
): Task {
  switch (slot.game) {
    case 'picture-match':
      return pictureMatch(slot, content, rnd);
    case 'word-match':
      return wordMatch(slot, content, rnd, audioAvailable);
    case 'hear-and-tap':
      return hearAndTap(slot, content, seen, rnd);
    case 'build-sentence':
      return buildSentence(slot, content, seen, rnd);
    case 'sentence-pick':
      return sentencePick(slot, content, seen, rnd);
    case 'balloon-hangman':
      return hangman(slot, content);
    case 'unscramble':
      return unscramble(slot, content, rnd);
    case 'feed':
      return feed(slot, content, seen, rnd);
    case 'memory':
      return memory(slot, content, seen, rnd);
    case 'type-word':
      return typeWord(slot, content);
    case 'parrot':
      return parrot(slot, content, seen, rnd);
    case 'potion':
      return potion(slot, content, seen, rnd);
    case 'detective':
      return detective(slot, content, seen, rnd);
    case 'stones':
      return stones(slot, content, seen, rnd);
    case 'planner':
      return planner(slot, content, seen, rnd);
  }
}
