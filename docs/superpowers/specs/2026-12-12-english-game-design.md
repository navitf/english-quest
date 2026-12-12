# English Learning Game for a 9-Year-Old Hebrew Speaker — Design

Date: 2026-12-12
Status: approved for planning (builder-check done 2026-12-12)

## Intent

A tablet game that teaches English to a 9-year-old girl whose first language
is Hebrew. Today she knows a small set of English words and very little
grammar (verb tenses and forms are mostly unknown). She can already read
and type Latin letters, so no alphabet stage is needed. The game must feel like a
real game first, with the English learning carried inside the fun. It starts
near zero and advances only as fast as she actually learns.

## Goals

- Teach **vocabulary**, **sentence structure / grammar** (especially verb
  tenses and forms), and **spelling**, as three tracked skills.
- **Gradual**: new material arrives in small, controlled doses.
- **Adaptive**: the game measures what she knows and spends her time on what
  is shaky, not on what is solid.
- **Fun**: she chooses to play it. Rewards, collecting, decorating, racing.
- **English-first**: Hebrew exists only as a safety net she can tap for help.
- Runs on an **Android tablet**, installable to the home screen, works offline.
- A **parent view** showing what she knows, what she is practicing, and
  time played.

## Non-goals

- Not a classroom curriculum or test prep. No scores shown as grades.
- Not multiplayer, no accounts, no server, no analytics sent anywhere.
- Not a Hebrew-to-English translation tool. Hebrew is a hint, not the medium.
- Not an app-store release. Web app only.

## Anti-goals (would make it a failure even if it "works")

- Feels like homework. Long text instructions, menus, lessons before play.
- Bilingual clutter: Hebrew visible everywhere by default.
- Frustration spirals: she fails repeatedly and the game keeps pushing the
  same hard thing.
- Spelling or grammar tasks that use words she has never seen.
- Punishing imagery (e.g. a literal hanging man).

## Constraints and decisions already made

| Decision | Choice | Who decided |
|---|---|---|
| Platform | Web app (PWA), installed to Android tablet home screen, offline-capable | parent |
| Hebrew | Safety-net only: tap a word/sentence for Hebrew; never shown by default | parent |
| Audio | Device text-to-speech (Web Speech API) for now; upgrade to bundled natural audio later if she dislikes it | parent (accepted my recommendation) |
| English variety | American English throughout: spelling (color, favorite), vocabulary, and an `en-US` TTS voice | parent |
| Target device | Samsung Galaxy Tab A9+ (11"), Chrome, English TTS voice pack installed; parent can test on it | parent |
| Delivery | A thin first slice ships early (Animal Garden, first 3 levels, 5-6 mini-games, parent view) and she starts playing; content and worlds are added while progress is preserved | my call |
| Hebrew lookup penalty | Long-press only; strength × 0.85 (lighter than a wrong answer); the item is re-queued in a later round, not the same one | my call |
| Themes | Cats and cute animals; an original "wizard school" world; an original "demigod camp" world (Greek-myth flavoured). No copyrighted Harry Potter / Percy Jackson assets or names. | parent asked for HP/PJ; the "original worlds instead of copyrighted assets" is my call |
| Spelling games | Required. Hangman-style (friendly variant), unscramble, type-what-you-hear, missing letter | parent |
| Mini-game variety | Matching, hear-and-tap, sentence building, fix-the-sentence, race, spelling games, drawing/decorating as reward | parent approved |
| Parent view | Simple progress page | parent approved |
| Content storage | All content and progress on-device (browser storage); no backend | my call |
| Tech stack | Plain TypeScript + a small reactive UI library (see "Left to the builder") | builder's call within limits |

## The player experience

### The world

On first launch she picks a **companion** (a cat or other cute animal) and
names it. The home screen is her companion's **room / camp hut**, initially
bare. Playing earns **stars** and unlocks **items**: furniture, pets,
costumes (wizard robes, camp t-shirts), race-car parts, and **colouring
pages**. Three themed areas open over time:

1. **Animal Garden** (first levels): cats, dogs, farm and jungle animals,
   colours, sizes, food.
2. **Wizard School** (mid levels): spells as verbs ("I can fly", "she is
   jumping"), magical objects, a potion-mixing mini-game for sentence
   building.
3. **Demigod Camp** (later levels): adventure verbs, past tense stories
   ("yesterday we climbed the hill"), monsters as vocabulary, quests as
   grammar sequences.

Each area has its own characters (original, not from the books), backgrounds,
and reward items. Cats appear throughout as helpers and collectibles.

### A session

A play session is 5–10 minutes. Opening the app shows the room; a big
"Play" button starts a **round** of 8–12 short tasks drawn by the adaptive
engine (see below). Tasks are mixed types so no two consecutive tasks look
alike. The round ends with a **reward moment**: stars, a chest opening, an
item for the room, or a colouring page. She can keep playing or go decorate.

There are no lessons. A new word or pattern is introduced *inside* a task:
the picture appears, the word is spoken and shown, she taps it; next time it
appears as a real question.

### Hebrew safety net

Every English word and sentence has a small **"?" / ear icon**. Tapping it
replays the audio; long-pressing (about 600 ms) shows the Hebrew
translation for 3 seconds. A second short tap only replays audio. The engine logs each Hebrew lookup as a weak
signal (the item is not yet solid) but never penalises it visibly. Game UI
labels (Play, Room, Shop) are English words with icons; the parent view
is in Hebrew.

### Mini-games

Vocabulary
- **Picture match**: hear/see a word, tap the right picture of 3–4.
- **Word match**: see a picture, tap the right word of 3–4.
- **Memory pairs** (delivered): flip cards, match picture to word (3 pairs;
  4 pairs in the hardest mode; at most pairs − 1 mismatches counts as
  correct).
- **Hear and tap**: a scene with several objects; "tap the black cat".
- **Feed the companion** (delivered): the companion says "I want the red
  apple!" (heard, not written); she taps the right one of 4 bobbing foods to
  feed it (one wrong item is the same food in another colour). Food words
  only; audio only.
- **Simon the parrot** (delivered): the parrot says 2–4 words (by mode);
  she taps their pictures (of 6) in the same order. A wrong tap makes the
  parrot repeat once; a second one reveals the order. Audio only.
- **Day planner** (delivered): "On Tuesday I swim." is heard; she taps the
  day card (of all seven) the verb picture belongs on. Day words; audio only.

Grammar / sentences
- **Build the sentence**: drag word tiles into order to match a picture
  ("The cat is sleeping").
- **Fix the sentence**: one tile is wrong ("She have a dog") — tap it and
  pick the fix.
- **Choose the form**: "Yesterday I ___ (walk / walked / walking) to
  school" with a picture cue of "yesterday".
- **Potion mixing** (delivered): one shelf per sentence slot with three
  picture bottles each; she picks the heard sentence's ingredients; the
  correct combination brews, a wrong one fizzles and shows the right
  bottles. Patterns with at least two slots; audio only.
- **Detective** (delivered): six suspects (subject picture with verb and
  place badges); she finds the one the heard sentence describes. Patterns
  with a subject and a verb; audio only.
- **Story stepping stones** (delivered, the "Story tiles" idea): three
  pictures tell a past-tense story; she puts the three sentence tiles on
  the river stones in picture order.

Spelling
- **Balloon hangman**: guess letters; each miss lets some air out of a
  balloon holding the companion. Never a hanging figure. Word is always one
  she already recognises; a picture is shown as a hint.
- **Unscramble**: drag scrambled letters into order (picture + audio cue).
- **Type what you hear** (delivered as "Spell the sound"): on-screen
  keyboard, word spoken; letters she gets right turn green as she types
  (wrong ones turn red; backspace allowed). Audio only.
- **Missing letter**: c_t with 3 letter choices.

Speed / race
- **Race**: a short timed round where each correct answer boosts her car;
  content is only *solid* items (review), never new material, so speed never
  meets confusion.

Reward / creative
- **Colouring pages**: unlocked line-art of cats, animals, wizard and camp
  scenes; simple tap-to-fill and brush colouring. Finished drawings hang in
  the room.
- **Room decorating**: drag items around.

### Feedback and tone

- Correct: short sparkle + companion animation + spoken "Yes! Cat." (word is
  repeated, reinforcing audio).
- Wrong: no buzzer; the wrong choice dims, the right one glows and is
  spoken, she taps it to continue. Then the same item returns later in the
  round in an easier form.
- Never "Game over". The round always completes.

## Learning design

### Content model

Content is a data file (JSON) with:

- **Words**: id, English text, Hebrew text, part of speech, image id,
  theme/area, level, optional audio override. Target: ~600 words across all
  levels. Example first levels: animals, colours, numbers 1–10, family,
  food, body, clothes, home, school, nature, verbs of daily life.
- **Patterns** (grammar items): id, name, level, a template with slots
  (e.g. `SUBJ is VERB-ing`), the forms it teaches, Hebrew explanation (one
  line, for the safety net), and example sentences built from words of the
  same or lower level.
- **Sentences**: generated from patterns + words where possible, with a
  curated list for irregulars and idioms. Every sentence has a picture cue
  (illustration or composed scene) and Hebrew translation.
- **Levels**: ordered list; each level = ~8–12 new words + 0–1 new pattern +
  which mini-games it enables.

### Grammar progression (verb-form focus)

1. Nouns + "a / the", colours, "It is a cat", "The cat is black".
2. "I have / I like", plurals (-s).
3. "He / she / it" + present simple with -s ("She likes cats").
4. "can / can't" + verb.
5. Present progressive ("is / are running").
6. "There is / there are", "some / many".
7. Past simple regular (-ed) with time cues ("yesterday").
8. Past simple irregular, high-frequency (went, saw, ate, had, made).
9. Questions: "Do you…?", "Is she…?", "What / Where / Who".
10. Future "going to" / "will".
11. Adjectives + comparison ("bigger than").
12. Mixed review and short stories.

Each new pattern is practiced with words from earlier levels, so grammar
and vocabulary never arrive together.

### Adaptive engine

Each **item** (word, pattern, spelling-of-word) has a **strength** 0–1 and a
**next-due** time, using a simple spaced-repetition scheme:

- New item: strength 0.2, shown in "introduce" mode (no wrong answer
  possible), then as a real task later in the same round.
- Correct answer: strength += (1 − strength) × 0.35; due interval grows
  (10 min → 1 day → 3 days → 1 week → 3 weeks).
- Wrong answer: strength × 0.6; due soon (same round).
- Hebrew lookup (long-press only, see safety net): strength × 0.85; due in
  the next round. Accidental double-taps do not count.
- Spelling strength is tracked separately from recognition strength; a word
  enters spelling games only when its recognition strength ≥ 0.6.

Round composition (8–12 tasks):
- ~40% due review items (weakest first),
- ~30% items from the current level not yet solid,
- ~20% new items, only if fewer than 3 items in the current level are weak,
- ~10% race / fun with solid items.
- Never more than 2 new items in one round (up to 4 when fewer than 4 items
  have been seen yet, so early rounds introduce words instead of repeating
  them). Never more than 2 consecutive tasks on the same item.
- Each item appears at most once per round (plus its introduce card). A word
  and its spelling never share a round. A round is 6–10 tasks; when the pool
  is too thin to reach 6 distinct tasks, items may appear twice. (Changed
  2026-12-12 after the parent's first test: too many repeats of one word.)

Difficulty within a task adapts by **mode**:
- Mode A (easiest): 2–3 choices, picture + audio + text.
- Mode B: 4 choices or free ordering of ≤4 tiles.
- Mode C (hardest): free typing / ordering of 5–7 tiles / no picture.
A wrong answer drops the item's mode one step for its next appearance; two
consecutive right answers raise it.

Topics (levels) are all open from the start: the home screen shows a card per
topic and she chooses which one is in focus; new words come from the focused
topic, and only words from topics that naturally fit it (each level lists
`mixWith`, e.g. Colors with Animals and Snack Time) join the round; other
topics' words wait until she picks that topic again. Grammar sentences still
draw on earlier words. (Changed 2026-12-12 at the parent's request.) A topic counts as complete when every item has been seen and ≥ 80%
have strength ≥ 0.7; completing the focused topic celebrates and moves the
focus to the next one, but she can switch back any time. Items never leave
the review pool. (Changed 2026-12-12 at the parent's request: the child
should be able to switch topics and advance herself.)

### Parent view

Hidden behind a simple gate (long-press the companion for 3 s then a 4-digit
code; default 1234, changeable). Shows, in Hebrew:

- current level and area,
- words known (strong), learning (medium), struggling (weak), with lists,
- grammar patterns in the same three buckets,
- spelling progress,
- minutes played per day for the last 14 days,
- buttons: reset progress (with confirmation), export progress as a file,
  import progress.

## Technical design (parent-approved shape; details left to builder)

- **Progressive Web App** served as static files; `manifest.json` +
  service worker caching everything (content, images, UI) for offline use.
  Installable from Chrome on Android via "Add to Home screen".
- **Hosting**: any static host (GitHub Pages or a local HTTP server on the
  home network). Builder picks; GitHub Pages recommended so updates reach the
  tablet by reload.
- **Audio**: Web Speech API `speechSynthesis` with an `en-US` voice,
  rate ≈ 0.85 for clarity. On startup the app checks that an English voice
  exists; if none, it shows a one-time Hebrew note to the parent on how to
  install one and falls back to text-only tasks (no hear-and-tap or
  type-what-you-hear) until a voice is available. Abstract behind an `AudioProvider`
  interface so bundled audio files can replace it later without touching
  game code.
- **Storage**: progress in IndexedDB (via a tiny wrapper), with
  `navigator.storage.persist()` requested so the browser does not evict it.
  Content shipped as JSON. Export/import as a downloadable JSON file.
- **Content evolves while she plays**: item ids (words, patterns) are
  stable strings that never change meaning; the content file carries a
  version; progress migration runs on content version change (re-split
  levels never lose per-item strength). The service worker uses a
  "download new version in background, activate on next launch" strategy
  so an update never interrupts a round.
- **Parent review of content**: word lists and Hebrew translations live in
  one readable JSON/CSV file per level so the parent can skim and correct
  them before a level ships.
- **Images**: original illustrations. Builder uses an open-licensed
  (CC0 / CC-BY) icon-and-illustration set for animals/objects plus a small
  set of generated or hand-made backgrounds and characters for the two
  story worlds. All assets must be licence-compatible with free
  redistribution. No copyrighted franchise material.
- **Orientation**: landscape tablet first, designed for the Galaxy Tab A9+
  (1920×1200) and tested at ~1280×800 as well;
  touch targets ≥ 56 px; large sans-serif type.
- **Text input**: an on-screen letter keyboard built into the game (not the
  OS keyboard) so spelling games stay consistent and big-fingered.
- **No network needed** after install; no telemetry.

## Left to the builder

- Exact framework (vanilla TS with a small reactive helper, Preact, or Svelte
  are all acceptable; pick what keeps bundle small and dev fast).
- Illustration source and style, within the licence rule above.
- Exact word lists per level and the sentence/pattern templates, within the
  grammar progression given.
- Animation library or hand-rolled CSS animations.
- Build tooling (Vite recommended).
- Test strategy: the adaptive engine and content validation (every sentence
  uses only words at or below its level; every word has image + Hebrew +
  level) must have automated tests; UI may be tested manually on the tablet.

## Delivery order (my call)

1. **Slice 1**: engine + content format + Animal Garden levels 1–3,
   picture match, word match, hear-and-tap, build-the-sentence (Mode A/B),
   balloon hangman, room with a few items, parent view, PWA install. She
   starts playing.
2. **Slice 2**: levels 4–7, remaining vocabulary and spelling games, race,
   colouring pages, Wizard School world.
   - Delivered 2026-12-12: Unscramble ("letters in a bag", tap-to-place) beside balloon hangman.
3. **Slice 3**: levels 8–12, story tiles, potion mixing, Demigod Camp,
   export/import, polish.

## Open questions

None at time of writing.
