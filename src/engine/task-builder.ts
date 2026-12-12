import type { Content, Word } from '../content/schema';
import type { Task } from '../games/types';
import { shuffle } from './rng';
import type { Slot } from './scheduler';
import { sentencesFor, type Sentence } from './sentences';
import type { Cue } from './types';

type Rnd = () => number;

const allWords = (content: Content): Word[] => content.levels.flatMap((l) => l.words);

function findWord(content: Content, id: string): Word {
  const w = allWords(content).find((x) => x.id === id);
  if (!w) throw new Error(`Unknown word id: ${id}`);
  return w;
}

/** How a word is glossed on its own in Hebrew: verbs by their infinitive ("run" = "לרוץ"). */
export const wordGloss = (w: Word): string => (w.pos === 'verb' ? (w.heInf ?? w.he) : w.he);

/** Colour tints read as "the red apple"; never for people ("the red mom"), places ("the green park") or uncountables ("the blue rain"). */
const tintable = (w: Word) => !w.tags?.includes('person') && !w.tags?.includes('place') && w.countable !== false;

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
    he: 'הקישי על ה' + adj.he,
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
      he: `הקישי על ה${noun.he} ה${adjHe}`,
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
    he: `הקישי על ה${noun.he}`,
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

/** A pattern's sentences and one picked at random, preferring sentences whose words are all seen. */
function pickSentence(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): { all: Sentence[]; sentence: Sentence } {
  const pattern = content.levels.flatMap((l) => l.patterns).find((p) => p.id === slot.itemId);
  if (!pattern) throw new Error(`Unknown pattern id: ${slot.itemId}`);
  const all = sentencesFor(pattern, content, pattern.level);
  if (all.length === 0) throw new Error(`No sentences for pattern: ${slot.itemId}`);
  const seenOnes = all.filter((s) => s.wordIds.every((id) => seen.has(id)));
  const pool = seenOnes.length > 0 ? seenOnes : all;
  return { all, sentence: pool[Math.floor(rnd() * pool.length)] };
}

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

/** Nouns the companion can be fed: not people, days, times of day or places. */
const NOT_FEEDABLE = ['person', 'day', 'time', 'place'];
export const feedable = (w: Word) => w.pos === 'noun' && !w.tags?.some((t) => NOT_FEEDABLE.includes(t));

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
 * "Feed the companion": "I want the red apple!" (spoken only). A level >= 2 tintable noun takes a
 * seen colour; the other three items are filler nouns (tinted too when the target is).
 */
function feed(slot: Slot, content: Content, seen: Set<string>, rnd: Rnd): Task {
  const noun = findWord(content, slot.itemId);
  const adjs = allWords(content).filter((w) => w.pos === 'adj' && w.level <= 2 && seen.has(w.id) && !UNTINTABLE.has(w.image));
  const nOthers = FEED_ITEMS - 1;

  if (noun.level >= 2 && adjs.length > 0 && tintable(noun)) {
    const adj = adjs[Math.floor(rnd() * adjs.length)];
    const pick = () => adjs[Math.floor(rnd() * adjs.length)];
    const others = fillers(noun, content, seen, rnd, (w) => feedable(w) && tintable(w));
    const pairs: { n: Word; a: Word }[] = [];
    const has = (n: Word, a: Word) => (n.id === noun.id && a.id === adj.id) || pairs.some((p) => p.n.id === n.id && p.a.id === a.id);
    // Different nouns first (any colour), then the same noun in another colour, then any other pair.
    for (const n of others) if (pairs.length < nOthers) pairs.push({ n, a: pick() });
    for (const a of shuffle(adjs, rnd)) if (pairs.length < nOthers && !has(noun, a)) pairs.push({ n: noun, a });
    for (const n of others) for (const a of adjs) if (pairs.length < nOthers && !has(n, a)) pairs.push({ n, a });
    const items = shuffle(
      [
        { cue: { image: noun.image, tint: tintOf(adj) } as Cue, correct: true },
        ...pairs.map(({ n, a }) => ({ cue: { image: n.image, tint: tintOf(a) } as Cue, correct: false })),
      ],
      rnd,
    );
    const adjHe = noun.gender === 'f' ? (adj.heF ?? adj.he) : adj.he;
    return {
      game: 'feed',
      itemId: slot.itemId,
      word: noun,
      items,
      speak: `I want the ${adj.en} ${noun.en}!`,
      answerText: `${adj.en} ${noun.en}`,
      he: `אני רוצה את ה${noun.he} ה${adjHe}!`,
    };
  }

  const others = fillers(noun, content, seen, rnd, feedable).slice(0, nOthers);
  const items = shuffle(
    [noun, ...others].map((w) => ({ cue: { image: w.image } as Cue, correct: w.id === noun.id })),
    rnd,
  );
  return {
    game: 'feed',
    itemId: slot.itemId,
    word: noun,
    items,
    speak: `I want the ${noun.en}!`,
    answerText: noun.en,
    he: `אני רוצה את ה${noun.he}!`,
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
  }
}
