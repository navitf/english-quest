# English Game — Slice 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the first playable slice: Animal Garden levels 1–3, five mini-games, companion + room, parent view, installable offline PWA on the Galaxy Tab A9+.

**Architecture:** A static Preact + TypeScript PWA. A pure, fully tested `engine/` (spaced repetition, round scheduling, sentence generation, task building) is driven by a thin UI layer. Content is authored as one readable JSON file per level and compiled into a single versioned `content.json`. Progress lives in IndexedDB on the device; nothing leaves the tablet.

**Tech Stack:** Vite 5, Preact 10, TypeScript 5, Vitest 2 (+ fake-indexeddb), idb-keyval, vite-plugin-pwa, @fontsource/fredoka + @fontsource/nunito (bundled, offline), Twemoji SVGs (CC-BY 4.0) for pictures.

**Spec:** `docs/superpowers/specs/2026-12-12-english-game-design.md`

## Global Constraints

- American English everywhere: spelling, vocabulary, and TTS voice `lang` starting with `en-US`, rate `0.85`.
- Hebrew is never shown by default. It appears only after a long-press of about `600 ms`, for `3 s`, and in the parent view (`dir="rtl"`).
- Hebrew lookup: `strength × 0.85`, due in the *next* round. Wrong: `strength × 0.6`, due in the *same* round. Correct: `strength += (1 − strength) × 0.35`; intervals `10 min → 1 day → 3 days → 1 week → 3 weeks`.
- Round: 8–12 tasks (this plan fixes it at **10**); ≤2 new items per round; never >2 consecutive tasks on the same item; new items only when fewer than 3 weak items in the current level. Weak = strength `< 0.4`; solid = strength `≥ 0.7`; learning = between.
- Spelling of a word only when its recognition strength `≥ 0.6`; spelling words contain letters only (no spaces).
- Level unlock when `≥ 80%` of the level's word + pattern items have strength `≥ 0.7`.
- Touch targets `≥ 56 px`; landscape first; design size `1920×1200`, must also work at `1280×800`.
- No network after install; no telemetry; no accounts.
- All images open-licensed (Twemoji, CC-BY 4.0) with attribution in `CREDITS.md` and the parent view. No franchise names or art.
- No "Game over", no buzzer sound, no hanging figure.
- Every commit message ends with `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Review Focus

Inputs the spec implies but is silent on; each has a pinned test in the owning task.

1. **The very first round**, when only 2 new items may enter and nothing is due: the round must still have 10 tasks (new items repeated in different games, never >2 in a row) and must not crash on an empty pool. → Task 6.
2. **Spelling words with repeated letters or a space** ("sheep", "ice cream"): hangman must reveal all copies of a guessed letter; multi-word items must never be chosen for spelling. → Tasks 2 and 12.
3. **Voices load asynchronously on Android Chrome** (`getVoices()` is empty until `voiceschanged`): the app must wait before declaring "no English voice". → Task 9.
4. **Content update removes or renames an item id**: migration must keep progress for every surviving id and must not crash on orphans. → Task 8.
5. **Long-press on a touch screen** fires `contextmenu` and text selection and may be cancelled by `pointercancel`: a cancelled press must not count as a Hebrew lookup, and a plain tap must never show Hebrew. → Task 10.

---

## File structure

```
english-game/
  package.json  vite.config.ts  tsconfig.json  vitest.config.ts  index.html  CREDITS.md
  content/levels/level-01.json  level-02.json  level-03.json   # parent-readable source
  scripts/build-content.mjs      # merges levels → src/content/content.json (adds version)
  scripts/copy-images.mjs        # Twemoji SVGs → public/img/<wordId>.svg
  src/
    main.tsx  app.tsx  app.css
    content/content.json  content/schema.ts  content/content.test.ts
    engine/types.ts  srs.ts  sentences.ts  scheduler.ts  unlock.ts  task-builder.ts  rng.ts (+ .test.ts each)
    storage/progress-store.ts (+test)  storage/play-log.ts (+test)
    audio/audio-provider.ts (+test)
    ui/long-press.ts (+test)  ui/HintButton.tsx  ui/Keyboard.tsx  ui/ImageCue.tsx  ui/Button.tsx
    screens/Welcome.tsx  Home.tsx  Round.tsx  Reward.tsx  Parent.tsx  ParentGate.tsx
    games/types.ts  PictureMatch.tsx  WordMatch.tsx  HearAndTap.tsx  BuildSentence.tsx  BalloonHangman.tsx
    room/catalog.ts  Room.tsx
    i18n/he.ts
```

Project root is `/Users/navitpadan/workspace/english` (becomes the git repo; app at root, not a subfolder).

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `index.html`, `src/main.tsx`, `src/app.tsx`, `src/app.css`, `.gitignore`, `src/smoke.test.ts`

**Produces:** a running dev server, `npm test` via Vitest, fonts bundled.

- [ ] **Step 1: Init git and Vite project at the repo root**

```bash
cd /Users/navitpadan/workspace/english && git init -b main
npm create vite@latest . -- --template preact-ts   # answer "ignore files" if prompted; keep docs/
npm i idb-keyval @fontsource/fredoka @fontsource/nunito
npm i -D vitest fake-indexeddb vite-plugin-pwa twemoji @types/node
```

- [ ] **Step 2: Configure Vitest** — `vitest.config.ts` with `environment: 'node'`, include `src/**/*.test.ts`, `scripts/**/*.test.mjs`. Add `"test": "vitest run"`, `"test:watch": "vitest"`, `"content": "node scripts/build-content.mjs"`, `"images": "node scripts/copy-images.mjs"` to `package.json` scripts; make `build` run `npm run content && vite build`.

- [ ] **Step 3: Write smoke test** `src/smoke.test.ts`: `expect(1 + 1).toBe(2)`.

- [ ] **Step 4: Run** `npm test` → PASS (1 test).

- [ ] **Step 5: App shell** — `index.html`: `<html lang="en">`, viewport `width=device-width, initial-scale=1, viewport-fit=cover`, title "English Quest". `src/main.tsx` imports `@fontsource/fredoka/600.css`, `@fontsource/nunito/700.css`, `./app.css`, renders `<App/>`. `src/app.css`: `html,body,#app{height:100%;margin:0}`, `body{font-family:Nunito,system-ui,sans-serif;font-size:22px;background:#f2f7ee;color:#243027;touch-action:manipulation;user-select:none}`, `.btn{min-height:56px;min-width:56px;font-size:24px;border-radius:18px}`, headings in Fredoka. `src/app.tsx` renders `<h1>English Quest</h1>` for now.

- [ ] **Step 6: Run** `npm run dev` in tmux (`tmux new-session -d -s english-dev 'npm run dev'`), open the printed URL, see the heading in Fredoka. Kill the session.

- [ ] **Step 7: Commit** `chore: scaffold Vite + Preact + Vitest project`.

---

### Task 2: Content schema, level files, and build script

**Files:**
- Create: `src/content/schema.ts`, `content/levels/level-01.json`, `level-02.json`, `level-03.json`, `scripts/build-content.mjs`, `src/content/content.test.ts`

**Produces:**
```ts
// src/content/schema.ts
export type Pos = 'noun' | 'adj';
export interface Word { id: string; en: string; he: string; pos: Pos;
  gender?: 'm' | 'f';        // nouns only
  heF?: string;              // adjectives: feminine Hebrew form
  hePlural?: string;         // countable nouns
  plural?: string;           // English irregular plural (e.g. "fish")
  countable?: boolean;       // default true for nouns
  image: string;             // "emoji:1f408" | "swatch:#d62828"
  level: number; }
export interface Pattern { id: string; name: string; level: number;
  templates: Template[]; heExplain: string; }
export interface Template { en: string[]; he: string;  // tokens; see Task 5 for slot syntax
  slots: Record<string, { pos: Pos; countable?: boolean }>; }
export interface Level { level: number; name: string; words: Word[]; patterns: Pattern[];
  games: GameId[]; }
export type GameId = 'picture-match' | 'word-match' | 'hear-and-tap' | 'build-sentence' | 'balloon-hangman';
export interface Content { version: number; levels: Level[]; }
```

- [ ] **Step 1: Write level files** with exactly this content (parent-reviewable; Hebrew for a girl speaker):

Level 1 "Animal Garden", games `picture-match, word-match, hear-and-tap, build-sentence, balloon-hangman`, pattern `p1-it-is-a`:
| id | en | he | gender | hePlural | plural | emoji |
|---|---|---|---|---|---|---|
| cat | cat | חתול | m | חתולים | | 1f408 |
| dog | dog | כלב | m | כלבים | | 1f415 |
| bird | bird | ציפור | f | ציפורים | | 1f426 |
| fish | fish | דג | m | דגים | fish | 1f41f |
| cow | cow | פרה | f | פרות | | 1f404 |
| horse | horse | סוס | m | סוסים | | 1f40e |
| pig | pig | חזיר | m | חזירים | | 1f416 |
| duck | duck | ברווז | m | ברווזים | | 1f986 |
| rabbit | rabbit | ארנב | m | ארנבים | | 1f407 |
| frog | frog | צפרדע | f | צפרדעים | | 1f438 |

`p1-it-is-a`: name "It is a …", template en `["It","is","a","{NOUN}"]`, he `"{ZE} {NOUN}"`, slots `{NOUN:{pos:'noun'}}`, heExplain `"ככה אומרים 'זה חתול' באנגלית: It is a cat"`.

Level 2 "Colors", same games, pattern `p2-the-noun-is-color`, adjectives (image = swatch):
| id | en | he | heF | swatch |
|---|---|---|---|---|
| red | red | אדום | אדומה | #d62828 |
| blue | blue | כחול | כחולה | #1d4ed8 |
| green | green | ירוק | ירוקה | #2f8f5b |
| yellow | yellow | צהוב | צהובה | #f4c20d |
| black | black | שחור | שחורה | #222222 |
| white | white | לבן | לבנה | #f8f8f8 |
| pink | pink | ורוד | ורודה | #f472b6 |
| purple | purple | סגול | סגולה | #7c3aed |
| brown | brown | חום | חומה | #8b5a2b |
| orange | orange | כתום | כתומה | #f97316 |

`p2-the-noun-is-color`: en `["The","{NOUN}","is","{ADJ}"]`, he `"ה{NOUN} {HU} {ADJ}"`, slots `{NOUN:{pos:'noun'}, ADJ:{pos:'adj'}}`, heExplain `"The cat is black = החתול הוא שחור"`.

Level 3 "Snack Time", same games, pattern `p3-i-have-i-like`:
| id | en | he | gender | hePlural | countable | emoji |
|---|---|---|---|---|---|---|
| apple | apple | תפוח | m | תפוחים | | 1f34e |
| banana | banana | בננה | f | בננות | | 1f34c |
| bread | bread | לחם | m | | false | 1f35e |
| milk | milk | חלב | m | | false | 1f95b |
| cake | cake | עוגה | f | עוגות | | 1f370 |
| egg | egg | ביצה | f | ביצים | | 1f95a |
| cheese | cheese | גבינה | f | | false | 1f9c0 |
| pizza | pizza | פיצה | f | פיצות | | 1f355 |
| cookie | cookie | עוגייה | f | עוגיות | | 1f36a |
| carrot | carrot | גזר | m | גזרים | | 1f955 |

`p3-i-have-i-like`: two templates: en `["I","have","a","{NOUN}"]` he `"יש לי {NOUN}"` slots `{NOUN:{pos:'noun',countable:true}}`; en `["I","like","{NOUN+s}"]` he `"אני אוהבת {NOUN+s}"` slots `{NOUN:{pos:'noun'}}`. heExplain `"I have = יש לי, I like = אני אוהבת. ברבים מוסיפים s: apples"`.

- [ ] **Step 2: Write `scripts/build-content.mjs`** — reads `content/levels/*.json` sorted, validates each against the shapes above (throw with file + field on error), writes `src/content/content.json` as `{ version, levels }` where `version = parseInt(sha1(JSON.stringify(levels)).slice(0, 8), 16)` so the number changes only when content changes (stable across machines and CI).

- [ ] **Step 3: Write failing tests** `src/content/content.test.ts` (imports the built JSON):
  - `every word has id, en, he, image, level` 
  - `ids are unique across levels`
  - `nouns have gender; countable nouns have hePlural; adjectives have heF`
  - `every emoji image is 'emoji:' + 4-5 hex chars, every swatch is 'swatch:#rrggbb'`
  - `spelling-eligible words contain letters only` → `expect(w.en).toMatch(/^[a-z]+$/)` for all slice-1 words
  - `every template slot named in en/he exists in slots` 

- [ ] **Step 4: Run** `npm run content && npm test` → PASS.
- [ ] **Step 5: Commit** `feat: content schema and levels 1-3`.

---

### Task 3: Image pipeline and ImageCue

**Files:**
- Create: `scripts/copy-images.mjs`, `CREDITS.md`, `src/ui/ImageCue.tsx`, `public/img/*.svg` (generated, committed)

**Produces:** `<ImageCue cue={Cue} size={number}/>`. `Cue` is defined in `src/engine/types.ts` (Task 4 creates that file; add it there now):
```ts
export interface Cue { image: string; tint?: string; count?: 1|2|3 }  // tint = swatch hex → colored silhouette
```

- [ ] **Step 1: `scripts/copy-images.mjs`** — for every word with `image: emoji:<code>` copy `node_modules/twemoji/assets/svg/<code>.svg` to `public/img/<wordId>.svg`; if the assets folder is missing, fetch `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/<code>.svg` instead. Also copy `1f431,1f436,1f430,1f98a` as `companion-cat/dog/bunny/fox.svg`. Exit non-zero on any missing file.
- [ ] **Step 2: Run** `npm run images`; `ls public/img | wc -l` → 24.
- [ ] **Step 3: `CREDITS.md`** — "Emoji artwork: Twemoji, © Twitter Inc. and contributors, CC-BY 4.0, https://github.com/twitter/twemoji". Fonts: Fredoka and Nunito, SIL OFL.
- [ ] **Step 4: `ImageCue.tsx`** — renders `count` copies in a flex row. `emoji:` without tint → `<img src="/img/<id>.svg">`. With tint → `<span style="mask-image:url(/img/<id>.svg);-webkit-mask-image:…;background:<tint>">` on a soft contrasting backdrop (`#e9eee7`). `swatch:` → rounded square filled with the color, border `2px solid #0003`. All `alt=""` (word must not leak through alt). The component takes `imageFor(wordId)` from a prop, not from `window`.
- [ ] **Step 5: Visual check** in dev server: temporarily render a cat, a black cat, a red swatch, 3 apples. Remove the temporary code.
- [ ] **Step 6: Commit** `feat: image pipeline (Twemoji) and ImageCue`.

---

### Task 4: Engine types and spaced repetition

**Files:**
- Create: `src/engine/types.ts`, `src/engine/srs.ts`, `src/engine/srs.test.ts`, `src/engine/rng.ts`

**Produces:**
```ts
// types.ts
export type ItemKind = 'word' | 'pattern' | 'spelling';
export type Mode = 0 | 1 | 2;                    // A, B, C
export type Result = 'correct' | 'wrong' | 'hint' | 'introduced';
export interface ItemState { id: string; kind: ItemKind; strength: number; due: number;
  streak: number; correctRun: number; mode: Mode; seen: boolean; notBeforeRound: number; }
export const spellingId = (wordId: string) => `spell:${wordId}`;
// srs.ts
export const INTERVALS_MS = [10*60e3, 86400e3, 3*86400e3, 7*86400e3, 21*86400e3];
export function newItem(id: string, kind: ItemKind): ItemState; // strength 0.2, due 0, mode 0, seen false, round 0
export function applyResult(s: ItemState, r: Result, now: number, round: number): ItemState; // pure
// rng.ts
export function seeded(seed: number): () => number;  // mulberry32, for deterministic tests
export function shuffle<T>(xs: T[], rnd: () => number): T[];
```

- [ ] **Step 1: Failing tests** `srs.test.ts`:
  - `correct raises strength by 35% of the gap`: from 0.2 → `toBeCloseTo(0.48)`; streak 1; `due === now + INTERVALS_MS[0]`.
  - `fifth and later correct uses the 3-week interval`: streak 5 → `due === now + INTERVALS_MS[4]`; streak 9 → same.
  - `wrong multiplies by 0.6, due now, mode drops, correctRun resets`: mode 1→0, mode 0 stays 0, streak 0.
  - `hint multiplies by 0.85 and defers to next round`: `notBeforeRound === round + 1`, `due === now`, mode unchanged.
  - `two consecutive corrects raise mode by one, capped at 2`.
  - `introduced marks seen, strength unchanged, due now`.
  - `strength stays within [0,1]`.
- [ ] **Step 2: Run** → FAIL (module not found).
- [ ] **Step 3: Implement** `newItem`, `applyResult`, `seeded`, `shuffle`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: spaced-repetition item state`.

---

### Task 5: Sentence generation

**Files:**
- Create: `src/engine/sentences.ts`, `src/engine/sentences.test.ts`

**Interfaces:**
- Consumes: `Content`, `Word`, `Pattern`, `Template` (Task 2).
- Produces:
```ts
export interface Sentence { patternId: string; templateIndex: number; en: string[];  // word tiles
  text: string; he: string; cue: Cue; wordIds: string[]; }
export function fillTemplate(t: Template, fill: Record<string, Word>): { en: string[]; he: string };
export function sentencesFor(pattern: Pattern, content: Content, maxLevel: number): Sentence[];
export function pluralEn(w: Word): string;   // w.plural ?? w.en + 's'
```
Slot syntax in templates: `{NOUN}` / `{ADJ}` = slot's word (en or he); `{NOUN+s}` = English plural / `hePlural`; `{ZE}` = `זה` if the NOUN slot's gender is `m`, else `זאת`; `{HU}` = `הוא`/`היא`; `{ADJ}` in Hebrew uses `heF` when NOUN is feminine. Cue: `{ image: noun.image, tint: adj swatch hex if ADJ present, count: 3 if +s }`. A `{NOUN+s}` template skips `countable:false` words; a slot with `countable:true` skips uncountables.

- [ ] **Step 1: Failing tests**:
  - `It is a cat / זה חתול`; `It is a bird / זאת ציפור`.
  - `The cow is red / הפרה היא אדומה` with cue tint `#d62828`.
  - `I like fish` (irregular plural), `I like apples / אני אוהבת תפוחים` with `count: 3`.
  - `I have a milk is never generated` (uncountable excluded from the countable template) and `I like milk / אני אוהבת חלב` is.
  - `sentencesFor only uses words with level <= maxLevel`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: sentence generation with Hebrew agreement`.

---

### Task 6: Round scheduler and level unlock

**Files:**
- Create: `src/engine/scheduler.ts`, `scheduler.test.ts`, `src/engine/unlock.ts`, `unlock.test.ts`

**Interfaces:**
- Consumes: `ItemState`, `newItem`, `Content`, `GameId`.
- Produces:
```ts
export interface Slot { itemId: string; kind: ItemKind; mode: Mode; game: GameId; introduce: boolean; }
export interface ProgressView { items: Record<string, ItemState>; currentLevel: number; round: number; }
export const ROUND_SIZE = 10;
export function composeRound(p: ProgressView, content: Content, now: number, rnd: () => number,
  audioAvailable: boolean): Slot[];
export function levelItemIds(content: Content, level: number): string[];   // word + pattern ids
export function isLevelComplete(p: ProgressView, content: Content, level: number): boolean; // ≥80% strength ≥0.7
```
Algorithm (the parts tests don't determine): pick ≤4 due review items (seen, `due<=now`, `notBeforeRound<=round`, weakest first); ≤3 current-level seen items with strength `<0.7`; ≤2 unseen current-level items if weak (`<0.4`) seen count in level `<3`; ≤1 solid item. Spelling: for each seen word with strength `≥0.6` ensure `spell:<id>` exists in the candidate set (create via `newItem` if absent; caller persists). Each new item yields an `introduce` slot then a task slot ≥2 positions later. Fill to `ROUND_SIZE` by cycling chosen items with a different game each time; then reorder so no item appears in 3 consecutive slots. Game per kind: word → `picture-match | word-match | hear-and-tap` (drop `hear-and-tap` when `!audioAvailable`), pattern → `build-sentence`, spelling → `balloon-hangman`; restrict to `level.games`.

- [ ] **Step 1: Failing tests**:
  - `first round on fresh progress has 10 slots, exactly 2 distinct new items, each introduced before tasked` (Review Focus 1).
  - `never three consecutive slots on the same item` (seeded, run 50 seeds).
  - `no new items when 3 weak items exist in the current level`.
  - `due items come first and weakest first`.
  - `hint-deferred item (notBeforeRound > round) is excluded`.
  - `spelling slot appears only for words with strength >= 0.6`.
  - `hear-and-tap never scheduled when audio unavailable`.
  - `isLevelComplete true at 8 of 10 solid, false at 7`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: adaptive round scheduler and level unlock`.

---

### Task 7: Task builder

**Files:**
- Create: `src/engine/task-builder.ts`, `task-builder.test.ts`, `src/games/types.ts`

**Interfaces:**
- Consumes: `Slot`, `Content`, `sentencesFor`, `Cue`, `shuffle`.
- Produces:
```ts
// games/types.ts
export type Task =
  | { game: 'picture-match'; itemId: string; word: Word; choices: Cue[]; answer: number; speak: string }
  | { game: 'word-match'; itemId: string; word: Word; cue: Cue; choices: string[]; answer: number; speak: string }
  | { game: 'hear-and-tap'; itemId: string; sentence: string; objects: { cue: Cue; correct: boolean }[]; speak: string }
  | { game: 'build-sentence'; itemId: string; sentence: Sentence; tiles: string[]; speak: string }
  | { game: 'balloon-hangman'; itemId: string; word: Word; cue: Cue; maxMisses: 6 }
export interface GameProps { task: Task; onResult: (r: 'correct' | 'wrong') => void; speak: (t: string) => void; he: string; }
// task-builder.ts
export function buildTask(slot: Slot, content: Content, seen: Set<string>, rnd: () => number): Task;
```
Choices: mode 0 → 3, mode 1 → 4, mode 2 → 4 without picture where applicable. Distractors come from the same level (seen or unseen is fine); the correct answer must be a seen word. Hear-and-tap uses a level-≤ pattern sentence ("tap the black cat") when `p2` is available, else "tap the cat"; 4–6 objects, exactly one correct.

- [ ] **Step 1: Failing tests**: `picture-match mode 0 has 3 choices, 1 correct`; `mode 1 has 4`; `distractors never equal the answer`; `hear-and-tap has exactly one correct object`; `build-sentence tiles are a permutation of sentence.en and never already in order`; `balloon-hangman word is lowercase letters`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: task builder`.

---

### Task 8: Progress store

**Files:**
- Create: `src/storage/progress-store.ts`, `progress-store.test.ts`, `src/storage/play-log.ts`, `play-log.test.ts`

**Produces:**
```ts
export interface Progress { schema: 1; contentVersion: number;
  companion: { kind: 'cat'|'dog'|'bunny'|'fox'; name: string } | null;
  currentLevel: number; round: number; items: Record<string, ItemState>;
  stars: number; unlocked: string[]; room: Record<string, { x: number; y: number }>;
  playLog: Record<string, number>;   // 'YYYY-MM-DD' → ms played
  parentPin: string; }               // default '1234'
export function defaultProgress(contentVersion: number): Progress;
export async function loadProgress(content: Content): Promise<Progress>;   // migrates
export async function saveProgress(p: Progress): Promise<void>;
export async function resetProgress(): Promise<void>;
export function migrate(p: Progress, content: Content): Progress;          // pure
export function exportJson(p: Progress): string;  export function importJson(s: string, content: Content): Progress;
// play-log.ts
export function addPlayTime(p: Progress, dayIso: string, ms: number): Progress;
export function lastNDays(p: Progress, today: Date, n: 14): { day: string; minutes: number }[];
```
Use `idb-keyval` key `'progress'`; on first load call `navigator.storage?.persist?.()` and ignore the result. Tests import `fake-indexeddb/auto`.

- [ ] **Step 1: Failing tests**: `load on empty store returns defaults with pin 1234 and level 1`; `save then load round-trips`; `migrate keeps states for surviving ids and leaves orphan ids untouched; updates contentVersion` (Review Focus 4); `migrate clamps currentLevel to the last existing level`; `importJson rejects a string without schema 1`; `lastNDays returns 14 entries, zeros for missing days, oldest first`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: on-device progress store with migration`.

---

### Task 9: Audio provider

**Files:**
- Create: `src/audio/audio-provider.ts`, `audio-provider.test.ts`

**Produces:**
```ts
export interface AudioProvider { available: boolean; speak(text: string): Promise<void>; stop(): void; }
export const nullAudio: AudioProvider;
export function createTtsAudio(synth: SpeechSynthesis, waitMs = 2000): Promise<AudioProvider>;
```
Wait for a non-empty `getVoices()` or `voiceschanged`, up to `waitMs`. Pick a voice whose `lang` starts with `en-US` (prefer `localService`), else any `en`. If none → `available: false`. `speak` sets `rate = 0.85`, `lang = 'en-US'`, cancels any current utterance first, resolves on `end`/`error`.

- [ ] **Step 1: Failing tests** with a fake `SpeechSynthesis`: `resolves available when voices arrive 500 ms later via voiceschanged` (Review Focus 3, fake timers); `unavailable after waitMs with no voices`; `prefers en-US over en-GB`; `speak uses rate 0.85 and the chosen voice`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat: TTS audio provider with voice detection`.

---

### Task 10: Shared UI: long-press hint, keyboard, app shell, welcome, home

**Files:**
- Create: `src/ui/long-press.ts`, `long-press.test.ts`, `src/ui/HintButton.tsx`, `src/ui/Keyboard.tsx`, `src/ui/Button.tsx`, `src/screens/Welcome.tsx`, `src/screens/Home.tsx`, `src/i18n/he.ts`
- Modify: `src/app.tsx`, `src/app.css`

**Produces:**
```ts
// long-press.ts (pure, testable with fake timers)
export function createLongPress(opts: { holdMs: 600; onTap: () => void; onLong: () => void;
  now?: () => number }): { down(): void; up(): void; cancel(): void; }
// HintButton.tsx: <HintButton speak={() => void} he={string} onLookup={() => void}/>
//   tap → speak(); hold 600ms → shows `he` for 3000ms in a bubble + onLookup(); onContextMenu preventDefault
// Keyboard.tsx: <Keyboard onKey={(ch: string) => void} disabled={Set<string>}/>  a–z, keys ≥56px
// app.tsx: screen state machine 'welcome' | 'home' | 'round' | 'reward' | 'parent'
```
App shell loads content, `loadProgress`, `createTtsAudio(window.speechSynthesis)`; shows `Welcome` if `companion` is null. `Welcome`: 4 companion pictures, a name field (on-screen `Keyboard`), "Let's go!". `Home`: the room (Task 13 fills it; placeholder here), companion with name, star count, big "Play" button, hidden parent gate on 3 s long-press of the companion (Task 14). When `!audio.available`, Home shows the Hebrew note from `he.ts`: `noVoice: "לא נמצא קול אנגלי בטאבלט. בהגדרות ← ניהול כללי ← טקסט לדיבור, התקינו קול English (United States). עד אז המשחק יעבוד בלי שמע."`.

- [ ] **Step 1: Failing tests** `long-press.test.ts`: `down then up before 600ms → onTap once, onLong never`; `down held 600ms → onLong once; subsequent up → no onTap`; `cancel during hold → neither fires` (Review Focus 5); `second quick tap → onTap again, never onLong`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Build components and shell** as specified; wire `pointerdown/pointerup/pointercancel/pointerleave` to `down/up/cancel`; add `contextmenu` preventDefault on the hint button.
- [ ] **Step 6: Manual check** in dev: tap plays audio (or no-op), hold shows Hebrew for 3 s, Welcome → Home flow works and persists after reload.
- [ ] **Step 7: Commit** `feat: app shell, welcome, home, hint long-press, keyboard`.

---

### Task 11: Vocabulary games

**Files:**
- Create: `src/games/PictureMatch.tsx`, `WordMatch.tsx`, `HearAndTap.tsx`, `src/games/feedback.ts`

**Interfaces:** each exports a Preact component of `GameProps`. Shared `feedback.ts`: `export function reveal(correctIndex, chosenIndex): 'correct' | 'wrong'` plus CSS classes `.dim`/`.glow`.

Behavior per spec: on first choice, if correct → sparkle class on the choice, `speak("Yes! " + word.en)`, `onResult('correct')` after 900 ms. If wrong → the chosen dims, the correct glows and is spoken, further taps on wrong choices ignored; tapping the glowing correct one calls `onResult('wrong')`. Each game speaks `task.speak` on mount (`PictureMatch` and `HearAndTap` always; `WordMatch` only in modes 0–1). `HintButton` is shown in each game with the Hebrew of the prompt word/sentence.

- [ ] **Step 1: Implement** the three components. Layout: prompt at top (large), choices as a 2×2 or 1×3 grid of 56 px+ cards; HearAndTap scatters objects on a garden-green backdrop at fixed slots.
- [ ] **Step 2: Manual check** each game via a temporary `?game=` dev switch in `app.tsx` using `buildTask` on fixture slots; remove the switch after.
- [ ] **Step 3: Commit** `feat: picture match, word match, hear and tap`.

---

### Task 12: Sentence and spelling games

**Files:**
- Create: `src/games/BuildSentence.tsx`, `src/games/BalloonHangman.tsx`, `src/games/hangman.ts`, `hangman.test.ts`

**Produces:**
```ts
// hangman.ts (pure)
export interface HangmanState { word: string; guessed: Set<string>; misses: number; maxMisses: number; }
export function guess(s: HangmanState, ch: string): HangmanState;
export function masked(s: HangmanState): string[];     // ['s','_','e','e','p'] style
export function status(s: HangmanState): 'playing' | 'won' | 'lost';
```
`BuildSentence`: tiles in a shuffled tray; tap moves a tile to the next empty slot in the answer row, tap in the answer row returns it; "Check" enabled when full. Correct → speak the sentence, `onResult('correct')`. Wrong → wrong tiles shake and the right order animates into place, spoken, then `onResult('wrong')`. `BalloonHangman`: the companion hangs from a balloon drawn as an SVG circle whose radius shrinks by 1/6 per miss; `Keyboard` disables guessed letters; the word's picture is the hint. Won → `speak(word)`, `onResult('correct')`; lost → the word is revealed and spoken, balloon lands softly (no fall), `onResult('wrong')`.

- [ ] **Step 1: Failing tests** `hangman.test.ts`: `guessing 'e' in 'sheep' reveals both e's` (Review Focus 2); `repeat guess does not add a miss`; `six misses → lost`; `all letters → won`; `masked length equals word length`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Build the two components**; manual check via the dev switch.
- [ ] **Step 6: Commit** `feat: build-the-sentence and balloon hangman`.

---

### Task 13: Round runner, reward, room

**Files:**
- Create: `src/screens/Round.tsx`, `src/screens/Reward.tsx`, `src/room/catalog.ts`, `src/room/Room.tsx`, `src/engine/round-runner.ts`, `round-runner.test.ts`
- Modify: `src/app.tsx`, `src/screens/Home.tsx`

**Produces:**
```ts
// round-runner.ts (pure)
export interface RoundState { slots: Slot[]; index: number; correct: number; wrong: number; }
export function startRound(slots: Slot[]): RoundState;
export function advance(st: RoundState, r: 'correct' | 'wrong'): RoundState;
// wrong: re-insert the same item at index+2 (or end) with mode max(0, mode-1), only if it is not already queued later
// room/catalog.ts
export const ROOM_ITEMS: { id: string; name: string; emoji: string; costStars: number }[]; // 8 items, 10 stars apart
export function nextUnlock(stars: number, unlocked: string[]): string | null;
```
`Round.tsx`: builds slots via `composeRound`, each slot → `buildTask` → renders the game; an `introduce` slot shows the picture + word big, speaks it, and advances on tap (records `introduced`). Every result calls `applyResult` and saves. End → `Reward.tsx`: stars earned = correct count; `nextUnlock` item animates into the room; if `isLevelComplete(currentLevel)` → `currentLevel++` and a celebration banner. Adds elapsed time with `addPlayTime`. `Room.tsx`: companion + unlocked items on a backdrop; items draggable (pointer events), positions saved.

- [ ] **Step 1: Failing tests** `round-runner.test.ts`: `wrong re-queues the item two slots later at a lower mode`; `wrong at the last slot appends`; `item is not re-queued twice`; `round ends when index reaches slots.length`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Build screens**, wire `Home → Round → Reward → Home`.
- [ ] **Step 6: Manual check**: play 3 full rounds; after reload, progress and room persist; level 2 unlocks after enough solid items (temporarily lower the threshold to verify the banner, then restore).
- [ ] **Step 7: Commit** `feat: round runner, rewards, room`.

---

### Task 14: Parent view

**Files:**
- Create: `src/screens/ParentGate.tsx`, `src/screens/Parent.tsx`, `src/engine/buckets.ts`, `buckets.test.ts`
- Modify: `src/i18n/he.ts`, `src/screens/Home.tsx`

**Produces:**
```ts
export type Bucket = 'strong' | 'learning' | 'weak';
export function bucket(strength: number): Bucket;   // ≥0.7 strong, <0.4 weak
export function bucketItems(p: Progress, content: Content): { words: Record<Bucket, Word[]>; patterns: Record<Bucket, Pattern[]>; spelling: Record<Bucket, Word[]> };
```
Gate: 3 s long-press on the companion (reuse `createLongPress` with `holdMs: 3000`) → PIN pad (digits 0–9, 56 px) → correct `parentPin` opens `Parent`. `Parent` is `dir="rtl"`, Hebrew strings from `he.ts`: current level and area name, the three buckets for words, patterns, spelling (English word + Hebrew), a 14-day bar list of minutes, buttons: change PIN, export (shows JSON in a textarea with a Copy button, since downloads are unreliable), import (paste JSON), reset (two-step confirm), and the Twemoji credit line.

- [ ] **Step 1: Failing tests** `buckets.test.ts`: `0.7 is strong, 0.69 learning, 0.39 weak`; `unseen items are excluded`; `spelling bucket lists words, not spell: ids`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Build gate and page.** Manual check: wrong PIN rejected, reset returns to Welcome, RTL layout reads correctly.
- [ ] **Step 6: Commit** `feat: Hebrew parent view behind PIN gate`.

---

### Task 15: PWA, offline, tablet layout

**Files:**
- Modify: `vite.config.ts`, `index.html`, `src/app.css`
- Create: `public/icons/icon-192.png`, `public/icons/icon-512.png` (companion cat on green, generated with a short script or exported from the SVG)

- [ ] **Step 1: vite-plugin-pwa** with `registerType: 'prompt'` (no auto reload; new version activates on next launch), `manifest`: name "English Quest", short_name "English", `display: 'fullscreen'`, `orientation: 'landscape'`, `background_color '#f2f7ee'`, `theme_color '#2f8f5b'`, icons. Workbox `globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}']`.
- [ ] **Step 2: Layout** — root `display:grid; height:100%`; game area scales with `clamp()` font sizes; test in Chrome device mode at 1920×1200 and 1280×800 landscape: no overflow, all tap targets ≥56 px (check with the device-mode ruler).
- [ ] **Step 3: Build and serve** `npm run build && npx vite preview --host` in tmux; open on the tablet over the home network; Chrome menu → "Add to Home screen"; launch from the icon; enable airplane mode; play a full round including audio.
- [ ] **Step 4: Commit** `feat: installable offline PWA`.

---

### Task 16: Hosting on GitHub Pages

**Files:**
- Create: `.github/workflows/pages.yml`
- Modify: `vite.config.ts` (`base: process.env.BASE_PATH ?? '/'`)

**Before running Step 2, confirm with the parent**: creating a public GitHub repository publishes the code and content (not progress). Offer a private repo + Pages if their plan allows it.

- [ ] **Step 1: Workflow** — on push to `main`: `npm ci`, `npm run images`, `BASE_PATH=/<repo>/ npm run build`, deploy `dist` with `actions/deploy-pages`.
- [ ] **Step 2: Create repo and push** `gh repo create english-game --source . --push` (public or private per the parent's answer); enable Pages (GitHub Actions source).
- [ ] **Step 3: Verify** the Pages URL loads on the tablet; reinstall the home-screen icon from that URL so future updates arrive by reload.
- [ ] **Step 4: Commit** `ci: deploy to GitHub Pages`.
