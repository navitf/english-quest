import type { Content, GameId } from '../content/schema';
import { newItem } from './srs';
import { shuffle } from './rng';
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

const MAX_REVIEW = 4;
const MAX_NOT_SOLID = 3;
const MAX_NEW = 2;
const MAX_SOLID = 1;
const MIN_POOL = 5;
/** Base cap on slots (introduce included) one item may take; raised for thin pools so rounds still fill. */
const MAX_PER_ITEM = 3;
/** Most balloon-hangman task slots in a round. */
const MAX_HANGMAN = 3;
const HANGMAN: GameId = 'balloon-hangman';
const WEAK = 0.4;
const WEAK_LIMIT = 3;
const SPELLING_READY = 0.6;
const WORD_GAMES: GameId[] = ['picture-match', 'word-match', 'hear-and-tap'];

interface Entry {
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

function gamesFor(e: Entry, content: Content, audioAvailable: boolean): GameId[] {
  const allowed = content.levels.find((l) => l.level === e.level)?.games ?? [];
  const wanted: GameId[] =
    e.kind === 'pattern'
      ? ['build-sentence']
      : e.kind === 'spelling'
        ? ['balloon-hangman']
        : WORD_GAMES.filter((g) => audioAvailable || g !== 'hear-and-tap');
  return wanted.filter((g) => allowed.includes(g));
}

interface Cand extends Entry {
  state: ItemState;
}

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
function selectNew(pool: Cand[], all: Cand[], level: number): Cand[] {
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
  return [...core, ...spelling].slice(0, MAX_NEW);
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
 * Priority-ordered slot list: chosen items (new ones as introduce + one task), then cycling fill.
 * Caps: max(3, ceil(ROUND_SIZE / items)) slots per item and MAX_HANGMAN hangman task slots.
 * Games are provisional here (only hangman matters for ordering); `assignGames` picks them after
 * ordering. Stops at `size` or when no item can take another slot.
 */
function baseSequence(
  chosen: Cand[],
  isNew: (c: Cand) => boolean,
  options: Map<string, GameId[]>,
  size: number,
): Pending[] {
  const perItem = new Map<string, number>();
  const n = (k: string) => perItem.get(k) ?? 0;
  const itemCap = Math.max(MAX_PER_ITEM, Math.ceil(ROUND_SIZE / Math.max(1, chosen.length)));
  let hangman = 0;
  const task = (c: Cand, room = 1): Pending | null => {
    if (n(c.id) + room > itemCap) return null;
    const opts = options.get(c.id)!.filter((g) => g !== HANGMAN || hangman < MAX_HANGMAN);
    if (opts.length === 0) return null;
    const game = opts.includes(HANGMAN) && opts.length === 1 ? HANGMAN : opts.find((g) => g !== HANGMAN)!;
    if (game === HANGMAN) hangman++;
    perItem.set(c.id, n(c.id) + 1);
    return { item: c, introduce: false, game };
  };

  const seq: Pending[] = [];
  const newTasks: Pending[] = [];
  const inRound: Cand[] = [];
  for (const c of chosen) {
    if (isNew(c)) {
      const t = task(c, 2); // needs room for its introduce slot too
      if (!t) continue;
      perItem.set(c.id, n(c.id) + 1);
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
  for (const e of contentIndex(content)) {
    const state = items[e.id];
    if (!state || e.level > p.currentLevel) continue;
    all.push({ ...e, state });
    games.set(e.id, gamesFor(e, content, audioAvailable));
  }
  const eligible = all.filter((c) => c.state.notBeforeRound <= p.round && games.get(c.id)!.length > 0);

  const chosen: Cand[] = [];
  const remaining = () => eligible.filter((c) => !chosen.includes(c));
  const review = selectDueReview(remaining(), now, rnd);
  chosen.push(...review);
  chosen.push(...selectNotSolid(remaining(), p.currentLevel, rnd));
  const fresh = selectNew(remaining(), all, p.currentLevel);
  const solid = selectSolid(remaining(), rnd);
  // order: review, not-solid, new, solid
  chosen.push(...fresh, ...solid);
  chosen.push(...selectBackfill(remaining(), chosen.length, rnd));
  if (chosen.length === 0) return [];

  const isNew = (c: Cand) => !c.state.seen;
  const picked = trimToFit(chosen, isNew);
  // A single item cannot fill a round without 3-in-a-row: give it as many slots as the rules allow.
  const size = picked.length >= 2 ? ROUND_SIZE : isNew(picked[0]) ? 1 : 2;
  let base = baseSequence(picked, isNew, games, size);
  // Caps (hangman, per item) can leave a round short: top up with more seen non-spelling items.
  const extra = weakestFirst(
    eligible.filter((c) => c.state.seen && c.kind !== 'spelling' && !picked.includes(c)),
    rnd,
  );
  while (base.length < size && extra.length > 0) {
    picked.push(extra.shift()!);
    base = baseSequence(picked, isNew, games, size);
  }
  const ordered = arrange(base, true) ?? arrange(base, false);
  if (!ordered) throw new Error('composeRound: no valid slot order');
  return assignGames(ordered, games, rnd);
}

/**
 * Final games in slot order: hangman stays where placed; otherwise a game different from the
 * item's previous slot where possible, least used in the round so far, ties random.
 */
function assignGames(ordered: Pending[], options: Map<string, GameId[]>, rnd: () => number): Slot[] {
  const used = new Map<GameId, number>();
  const last = new Map<string, GameId>();
  return ordered.map(({ item, introduce, game: provisional }) => {
    let game = provisional;
    if (!introduce && provisional !== HANGMAN) {
      const opts = options.get(item.id)!.filter((g) => g !== HANGMAN);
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
