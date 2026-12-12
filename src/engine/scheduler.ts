import type { Content, GameId, Template } from '../content/schema';
import { newItem } from './srs';
import { shuffle } from './rng';
import { feedable } from './word-rules';
import { sentencesFor, type Sentence } from './sentences';
import { hasStory } from './stories';
import { spellingId, type ItemKind, type ItemState, type Mode } from './types';
import { SOLID } from './unlock';

export interface Slot {
  itemId: string;
  kind: ItemKind;
  mode: Mode;
  game: GameId;
  introduce: boolean;
}
export interface ProgressView {
  items: Record<string, ItemState>;
  currentLevel: number;
  round: number;
}
export const ROUND_SIZE = 10;
/** A round shorter than this may give items a second task slot; otherwise each item appears once. */
export const MIN_ROUND = 6;

const MAX_REVIEW = 4;
const MAX_NOT_SOLID = 3;
const MAX_NEW = 2;
/** When fewer than THIN_SEEN seen items exist, up to this many new items may enter instead of repeating. */
const MAX_NEW_THIN = 4;
const THIN_SEEN = 4;
const MAX_SOLID = 1;
const MIN_POOL = 5;
/** Most balloon-hangman task slots in a round. */
const MAX_HANGMAN = 3;
const HANGMAN: GameId = 'balloon-hangman';
const WEAK = 0.4;
const WEAK_LIMIT = 3;
const SPELLING_READY = 0.6;
/** picture-match first: a new word's introduce slot uses it. */
const WORD_GAMES: GameId[] = ['picture-match', 'word-match', 'hear-and-tap', 'feed', 'memory', 'parrot', 'planner'];
/** Games that only work when the prompt can be heard. */
const AUDIO_ONLY: GameId[] = ['hear-and-tap', 'sentence-pick', 'feed', 'type-word', 'parrot', 'potion', 'detective', 'planner'];
const SPELLING_GAMES: GameId[] = [HANGMAN, 'unscramble', 'type-word'];
/** build-sentence first: a new pattern's introduce slot uses it. sentence-pick needs audio (the sentence is only heard). */
const PATTERN_GAMES: GameId[] = ['build-sentence', 'sentence-pick', 'potion', 'detective', 'stones'];

export interface Entry {
  id: string;
  kind: ItemKind;
  level: number;
}

/** Every schedulable id in content order: per level, words, then patterns, then spelling ids. */
function contentIndex(content: Content): Entry[] {
  const out: Entry[] = [];
  for (const l of content.levels) {
    for (const w of l.words) out.push({ id: w.id, kind: 'word', level: l.level });
    for (const p of l.patterns) out.push({ id: p.id, kind: 'pattern', level: l.level });
    for (const w of l.words) out.push({ id: spellingId(w.id), kind: 'spelling', level: l.level });
  }
  return out;
}

/**
 * p.items plus fresh `newItem` state for every word/pattern at levels <= currentLevel
 * that has none, and for `spell:` ids of seen words with strength >= 0.6. Does not mutate p.
 */
export function materializeItems(p: ProgressView, content: Content): Record<string, ItemState> {
  const items = { ...p.items };
  for (const l of content.levels) {
    if (l.level > p.currentLevel) continue;
    for (const w of l.words) items[w.id] ??= newItem(w.id, 'word');
    for (const x of l.patterns) items[x.id] ??= newItem(x.id, 'pattern');
    for (const w of l.words) {
      const s = items[w.id];
      const sid = spellingId(w.id);
      if (s.seen && s.strength >= SPELLING_READY) items[sid] ??= newItem(sid, 'spelling');
    }
  }
  return items;
}

/**
 * sentence-pick only for patterns whose every template has >= 2 slots: with one slot ("It is a cat")
 * the picture alone gives the answer away.
 */
const multiSlot = (patternId: string, content: Content) => everyTemplate(patternId, content, (t) => Object.keys(t.slots).length >= 2);

/** Whether pattern `patternId` exists and every one of its templates passes `ok`. */
const everyTemplate = (patternId: string, content: Content, ok: (t: Template) => boolean): boolean => {
  const p = content.levels.flatMap((l) => l.patterns).find((x) => x.id === patternId);
  return p !== undefined && p.templates.every(ok);
};

/**
 * Detective: a pictured subject (SUBJ) doing a VERB, so each suspect is a subject picture with a
 * verb badge (p5, p6, p7, p9a, p9b). "On Monday I read" has no one to picture.
 */
const detectiveFits = (patternId: string, content: Content) =>
  everyTemplate(patternId, content, (t) => 'SUBJ' in t.slots && 'VERB' in t.slots && Object.keys(t.slots).length >= 2);

/** Stepping stones: past-tense stories ("Yesterday the dog walked"). */
const pastTense = (patternId: string, content: Content) => everyTemplate(patternId, content, (t) => t.en.includes('{VERB+ed}'));

const sentenceCache = new WeakMap<Content, Map<string, Sentence[]>>();
/** A pattern's sentences (cached per content object: gamesFor runs for every item of every round). */
function patternSentences(patternId: string, content: Content): Sentence[] {
  let m = sentenceCache.get(content);
  if (!m) sentenceCache.set(content, (m = new Map()));
  let xs = m.get(patternId);
  if (!xs) {
    const p = content.levels.flatMap((l) => l.patterns).find((x) => x.id === patternId);
    xs = p ? sentencesFor(p, content, p.level) : [];
    m.set(patternId, xs);
  }
  return xs;
}

/** Stones never uses an unseen word: some subject needs a 3-sentence story of seen words only. */
const seenStory = (patternId: string, content: Content, seen: ReadonlySet<string>) =>
  hasStory(patternSentences(patternId, content).filter((s) => s.wordIds.every((id) => seen.has(id))));

/** The parrot says at least two words: the item and another seen word of its level or mixWith levels. */
const PARROT_MIN_SEEN = 2;

/** Memory needs 3 pairs from the word's level: the word itself (seen by its task) and 2 other seen words. */
const MEMORY_MIN_SEEN = 3;

/**
 * The games item `e` may play: its kind's games allowed by its level, minus audio-only ones without
 * audio, with per-game rules (feed: feedable nouns; memory: enough seen words in the level; planner:
 * days; potion: multi-slot patterns; detective: SUBJ + VERB patterns; stones: past-tense patterns with a
 * story of seen words; parrot: another seen word nearby).
 */
export function gamesFor(e: Entry, content: Content, audioAvailable: boolean, seen: ReadonlySet<string>): GameId[] {
  const level = content.levels.find((l) => l.level === e.level);
  const allowed = level?.games ?? [];
  const seenInLevel = () => 1 + (level?.words.filter((w) => w.id !== e.id && seen.has(w.id)).length ?? 0);
  const near = new Set([e.level, ...(level?.mixWith ?? [])]);
  const seenNear = () =>
    1 + content.levels.filter((l) => near.has(l.level)).flatMap((l) => l.words).filter((w) => w.id !== e.id && seen.has(w.id)).length;
  const word = e.kind === 'word' ? content.levels.flatMap((l) => l.words).find((w) => w.id === e.id) : undefined;
  const fits = (g: GameId) => {
    if (!audioAvailable && AUDIO_ONLY.includes(g)) return false;
    if (g === 'sentence-pick') return multiSlot(e.id, content);
    if (g === 'feed') return word !== undefined && feedable(word);
    if (g === 'memory') return seenInLevel() >= MEMORY_MIN_SEEN;
    if (g === 'planner') return word?.tags?.includes('day') === true;
    if (g === 'potion') return multiSlot(e.id, content);
    if (g === 'detective') return detectiveFits(e.id, content);
    if (g === 'stones') return pastTense(e.id, content) && seenStory(e.id, content, seen);
    if (g === 'parrot') return seenNear() >= PARROT_MIN_SEEN;
    return true;
  };
  const wanted = e.kind === 'pattern' ? PATTERN_GAMES : e.kind === 'spelling' ? SPELLING_GAMES : WORD_GAMES;
  return wanted.filter((g) => allowed.includes(g) && fits(g));
}

interface Cand extends Entry {
  state: ItemState;
}

/** A word and its spelling item belong to one family and never share a round. */
const family = (id: string) => id.replace(/^spell:/, '');

const weakestFirst = (xs: Cand[], rnd: () => number) =>
  shuffle(xs, rnd).sort((a, b) => a.state.strength - b.state.strength);

function selectDueReview(pool: Cand[], now: number, rnd: () => number): Cand[] {
  return weakestFirst(pool.filter((c) => c.state.seen && c.state.due <= now), rnd).slice(0, MAX_REVIEW);
}

function selectNotSolid(pool: Cand[], level: number, rnd: () => number): Cand[] {
  const xs = pool.filter((c) => c.level === level && c.state.seen && c.state.strength < SOLID);
  return weakestFirst(xs, rnd).slice(0, MAX_NOT_SOLID);
}

/**
 * Unseen words and patterns from any level <= current (current level first, then lower levels
 * ascending; words before patterns within a level), then unseen spelling ids (content order),
 * only while fewer than 3 current-level words/patterns are weak.
 */
function selectNew(pool: Cand[], all: Cand[], level: number, limit: number): Cand[] {
  const weak = all.filter(
    (c) => c.level === level && c.kind !== 'spelling' && c.state.seen && c.state.strength < WEAK,
  ).length;
  if (weak >= WEAK_LIMIT) return [];
  const unseen = pool.filter((c) => !c.state.seen);
  const rank = (c: Cand) => (c.level === level ? 0 : 1);
  const kindRank = (c: Cand) => (c.kind === 'word' ? 0 : 1);
  const core = unseen
    .filter((c) => c.kind !== 'spelling' && c.level <= level)
    .sort((a, b) => rank(a) - rank(b) || a.level - b.level || kindRank(a) - kindRank(b));
  const spelling = unseen.filter((c) => c.kind === 'spelling');
  return [...core, ...spelling].slice(0, limit);
}

/** Remaining seen items, weakest first, to bring a thin pool up to MIN_POOL. */
function selectBackfill(pool: Cand[], have: number, rnd: () => number): Cand[] {
  return weakestFirst(pool.filter((c) => c.state.seen), rnd).slice(0, Math.max(0, MIN_POOL - have));
}

function selectSolid(pool: Cand[], rnd: () => number): Cand[] {
  return shuffle(pool.filter((c) => c.state.seen && c.state.strength >= SOLID), rnd).slice(0, MAX_SOLID);
}

interface Pending {
  item: Cand;
  introduce: boolean;
  game: GameId;
}

/**
 * Priority-ordered slot list: chosen items (new ones as introduce + one task), then, while the
 * round is short and `taskCap` allows, a cycling fill. Caps: `taskCap` task slots per item
 * (introduce slots not counted) and MAX_HANGMAN hangman task slots. Games are provisional here
 * (only hangman matters for ordering: an item that may play it holds it while under the cap);
 * `assignGames` picks them after ordering.
 */
function baseSequence(
  chosen: Cand[],
  isNew: (c: Cand) => boolean,
  options: Map<string, GameId[]>,
  size: number,
  taskCap: number,
): Pending[] {
  const perItem = new Map<string, number>();
  const n = (k: string) => perItem.get(k) ?? 0;
  let hangman = 0;
  const task = (c: Cand): Pending | null => {
    if (n(c.id) + 1 > taskCap) return null;
    const opts = options.get(c.id)!.filter((g) => g !== HANGMAN || hangman < MAX_HANGMAN);
    if (opts.length === 0) return null;
    const game = opts.includes(HANGMAN) ? HANGMAN : opts[0];
    if (game === HANGMAN) hangman++;
    perItem.set(c.id, n(c.id) + 1);
    return { item: c, introduce: false, game };
  };

  const seq: Pending[] = [];
  const newTasks: Pending[] = [];
  const inRound: Cand[] = [];
  for (const c of chosen) {
    if (isNew(c)) {
      const t = task(c);
      if (!t) continue;
      seq.push({ item: c, introduce: true, game: options.get(c.id)![0] });
      newTasks.push(t);
      inRound.push(c);
    } else {
      const t = task(c);
      if (!t) continue;
      seq.push(t);
      inRound.push(c);
    }
  }
  seq.push(...newTasks);
  for (let i = 0, stalled = 0; seq.length < size && inRound.length > 0 && stalled < inRound.length; i++) {
    const t = task(inRound[i % inRound.length]);
    if (t) {
      seq.push(t);
      stalled = 0;
    } else stalled++;
  }
  return seq.slice(0, size);
}

const isHangman = (s: Pending) => !s.introduce && s.game === 'balloon-hangman';

/**
 * Orders `seq` so no item fills 3 consecutive slots, every task slot of an introduced item comes
 * >= 2 positions after its introduce slot, and (when `spreadHangman` and any other slot exists)
 * no two hangman slots are adjacent. Depth-first, preferring base order.
 */
function arrange(seq: Pending[], spreadHangman: boolean): Pending[] | null {
  const spread = spreadHangman && seq.some((s) => !isHangman(s));
  const introAt = new Map<string, number>();
  const hasIntro = new Set(seq.filter((s) => s.introduce).map((s) => s.item.id));
  const out: Pending[] = [];
  const used = seq.map(() => false);
  const fits = (s: Pending, pos: number) => {
    const id = s.item.id;
    if (pos >= 2 && out[pos - 1].item.id === id && out[pos - 2].item.id === id) return false;
    if (spread && pos >= 1 && isHangman(s) && isHangman(out[pos - 1])) return false;
    if (!s.introduce && hasIntro.has(id)) {
      const at = introAt.get(id);
      return at !== undefined && pos - at >= 2;
    }
    return true;
  };
  const go = (pos: number): boolean => {
    if (pos === seq.length) return true;
    const tried = new Set<string>();
    for (let i = 0; i < seq.length; i++) {
      const s = seq[i];
      const key = `${s.item.id}|${s.introduce}`;
      if (used[i] || tried.has(key) || !fits(s, pos)) continue;
      tried.add(key);
      used[i] = true;
      out.push(s);
      if (s.introduce) introAt.set(s.item.id, pos);
      if (go(pos + 1)) return true;
      out.pop();
      if (s.introduce) introAt.delete(s.item.id);
      used[i] = false;
    }
    return false;
  };
  return go(0) ? out : null;
}

/** Drops lowest-priority non-new items (solid, then not-solid, then review) until the slots fit the round. */
function trimToFit(chosen: Cand[], isNew: (c: Cand) => boolean): Cand[] {
  const out = chosen.slice();
  const need = () => out.reduce((n, c) => n + (isNew(c) ? 2 : 1), 0);
  for (let i = out.length - 1; i >= 0 && need() > ROUND_SIZE; i--) {
    if (!isNew(out[i])) out.splice(i, 1);
  }
  return out;
}

export function composeRound(
  p: ProgressView,
  content: Content,
  now: number,
  rnd: () => number,
  audioAvailable: boolean,
): Slot[] {
  const items = materializeItems(p, content);
  const games = new Map<string, GameId[]>();
  const all: Cand[] = [];
  // currentLevel is the topic in focus. A round draws only on that topic plus the topics its
  // content lists in `mixWith` (natural fits, e.g. colors with animals); words of other topics
  // wait until she picks them again. Grammar templates may still use earlier words.
  const focus = content.levels.find((l) => l.level === p.currentLevel);
  const allowedLevels = new Set<number>([p.currentLevel, ...(focus?.mixWith ?? [])]);
  const seenIds = new Set(Object.values(items).filter((s) => s.seen).map((s) => s.id));
  for (const e of contentIndex(content)) {
    const state = items[e.id];
    if (!state || !allowedLevels.has(e.level)) continue;
    all.push({ ...e, state });
    games.set(e.id, gamesFor(e, content, audioAvailable, seenIds));
  }
  const eligible = all.filter((c) => c.state.notBeforeRound <= p.round && games.get(c.id)!.length > 0);

  const chosen: Cand[] = [];
  const families = () => new Set(chosen.map((c) => family(c.id)));
  const remaining = () => {
    const fams = families();
    return eligible.filter((c) => !fams.has(family(c.id)));
  };
  const seenCount = eligible.filter((c) => c.state.seen).length;
  const newLimit = seenCount < THIN_SEEN ? MAX_NEW_THIN : MAX_NEW;
  // order: review, not-solid, new, solid, backfill — a family (word + its spelling) enters a
  // round at most once, also within a single selection batch
  const add = (cands: Cand[]) => {
    for (const c of cands) if (!families().has(family(c.id))) chosen.push(c);
  };
  add(selectDueReview(remaining(), now, rnd));
  add(selectNotSolid(remaining(), p.currentLevel, rnd));
  add(selectNew(remaining(), all, p.currentLevel, newLimit));
  add(selectSolid(remaining(), rnd));
  add(selectBackfill(remaining(), chosen.length, rnd));
  if (chosen.length === 0) return [];

  const isNew = (c: Cand) => !c.state.seen;
  const picked = trimToFit(chosen, isNew);
  // A lone new item gets its introduce slot only (its task must come >= 2 slots later).
  const size = picked.length >= 2 ? ROUND_SIZE : isNew(picked[0]) ? 1 : ROUND_SIZE;
  // Each item once; a short round first widens the pool with more seen items (any family not
  // already in the round), and only if still shorter than MIN_ROUND lets items appear twice.
  const extra = weakestFirst(
    eligible.filter((c) => c.state.seen && c.kind !== 'spelling' && !picked.includes(c)),
    rnd,
  );
  let base = baseSequence(picked, isNew, games, size, 1);
  while (base.length < size && extra.length > 0) {
    const fams = new Set(picked.map((c) => family(c.id)));
    const next = extra.findIndex((c) => !fams.has(family(c.id)));
    if (next < 0) break;
    picked.push(extra.splice(next, 1)[0]);
    base = baseSequence(picked, isNew, games, size, 1);
  }
  if (base.length < Math.min(MIN_ROUND, size)) base = baseSequence(picked, isNew, games, size, 2);
  const ordered = arrange(base, true) ?? arrange(base, false);
  if (!ordered) throw new Error('composeRound: no valid slot order');
  return assignGames(ordered, games, rnd);
}

/**
 * Final games in slot order: hangman is only ever chosen where it was placed (so the cap and
 * spacing hold), and such a slot may switch to another spelling game; every slot picks a game
 * different from the item's previous slot where possible, least used in the round so far, ties random.
 */
function assignGames(ordered: Pending[], options: Map<string, GameId[]>, rnd: () => number): Slot[] {
  const used = new Map<GameId, number>();
  const last = new Map<string, GameId>();
  return ordered.map(({ item, introduce, game: provisional }) => {
    let game = provisional;
    if (!introduce) {
      const opts = options.get(item.id)!.filter((g) => g !== HANGMAN || provisional === HANGMAN);
      const fresher = opts.filter((g) => g !== last.get(item.id));
      const pool0 = fresher.length > 0 ? fresher : opts;
      const least = Math.min(...pool0.map((g) => used.get(g) ?? 0));
      const pool = pool0.filter((g) => (used.get(g) ?? 0) === least);
      game = pool[Math.floor(rnd() * pool.length)];
    }
    if (!introduce) {
      used.set(game, (used.get(game) ?? 0) + 1);
      last.set(item.id, game);
    }
    return { itemId: item.id, kind: item.kind, mode: item.state.mode, game, introduce };
  });
}
