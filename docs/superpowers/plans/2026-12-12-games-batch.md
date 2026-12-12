# Eight new mini-games — brief

Parent request (2026-12-12): build games 1, 3, 4 (batch A) and 5, 6, 8, 9, 10 (batch B) from the suggestion list. Conventions: every game is a component of `GameProps` shape (`task`, `onResult('correct'|'wrong')`, `speak`, `he`, `onLookup?`), rendered via `GameView`, has a dev route `?game=<id>`, speaks its prompt on mount, shows a `HintButton` (Hebrew via long-press; verbs gloss with `wordGloss`), never shows "Game over", uses no buzzer, clears timers with `useTimeouts`, keeps tap targets ≥ 56 px, is listed in every level's `games`, and is validated in build-content. `gamesFor` decides eligibility per item kind (word / pattern / spelling) and drops audio-only games when `!audioAvailable`. Grading always applies to the slot's item only.

All games may use any word she has already SEEN (`seen` set passed to `buildTask`) as filler; never an unseen word as a correct answer. Pictures via `ImageCue`; composed pictures use the new `Cue.badges?: string[]` (up to two small emoji/image badges drawn at the bottom-right of the main picture, each ~35% size) — add to `Cue`, `ImageCue` (render badges as nested `ImageCue`s), and a render test.

## Batch A

### A1 `feed` — Feed the companion (word items, audio-only)
- Prompt: the companion (`progress.companion.kind` is NOT available to games; pass `companionKind` through `GameProps` as an optional field set by Round) with an open-mouth look (CSS wobble on a `.feed-mouth` element) and a speech bubble with an ear icon; the sentence is spoken, not written: for a food/animal/object noun at level ≥ 2 with a seen adjective: `"I want the red apple!"`, else `"I want the apple!"`; Hebrew `"אני רוצה את התפוח האדום!"` / `"אני רוצה את התפוח!"` (adjective gendered by the noun; definite article ה on both).
- 4 items float slowly across the lower half (`.feed-item`, CSS animation, ≥ 96 px, `ImageCue` with tint when an adjective is used); tap-to-feed (not drag): tapping the right one animates it to the mouth, a happy face, `speak("Yum! " + word.en)`, `onResult('correct')` after 900 ms; a wrong one bounces off with a "bleh" face (CSS), the right one glows, is spoken, tap it → `onResult('wrong')`.
- Eligible: word items with pos noun and NOT tagged person/day/time/place; adjective items are not eligible.

### A3 `memory` — Memory pairs (word items)
- Board of 6 face-down cards = 3 pairs: the target word + 2 other seen words of the same level (or lower). Each pair = picture card + word card (text); mode 2 uses picture + Hebrew? NO — English only: mode 2 pairs English word with its picture too (same as others) but with 4 pairs (8 cards). Tap two cards: match → both stay face up with `glow`; mismatch → flip back after 700 ms. Speak the English word on every match. Board solved → `onResult(mismatches <= 2 ? 'correct' : 'wrong')` after 900 ms (grading concerns the target item only; the parent sees it as one task). Pure helper `src/games/memory.ts` (`flip`, `isSolved`, `mismatches`) with tests.
- Eligible: word items whose level has ≥ 3 seen words.

### A4 `type-word` — Spell the sound (spelling items, audio-only)
- The word is spoken on mount and NOT shown; the picture is NOT shown in mode 2, shown small (120 px) in modes 0–1. On-screen `Keyboard` with ⌫; typed letters appear in slots (`word.en.length` slots); each letter turns green when it matches the word at that position and red-shakes when it does not (she can backspace). Auto-check when all slots are filled: all green → `speak(word)`, `onResult('correct')` after 900 ms; else reveal the word with `glow`, speak, "Next" → `onResult('wrong')`. Ear button replays.
- Eligible: spelling items (hangman / unscramble / type-word now alternate); dropped without audio.

## Batch B

### B5 `parrot` — Simon the parrot (word items, audio-only)
- A parrot (🦜 emoji, large) says a sequence of N words with 500 ms gaps (N = 2 in mode 0, 3 in mode 1, 4 in mode 2): the target word plus seen words of allowed levels. Then 6 pictures appear (the N spoken + fillers); she taps them in the spoken order. Each correct tap gets a number badge; a wrong tap shakes and the parrot repeats the whole sequence once (second mistake → reveal order with numbers, spoken, "Next" → `onResult('wrong')`). Full order right → parrot squawks "Great!" (speak), `onResult('correct')`. Pure helper `src/games/sequence.ts` (`nextExpected`, `tap(state, id)`) with tests.
- Eligible: word items; dropped without audio.

### B6 `potion` — Potion mixing (pattern items with ≥ 2 slots)
- A cauldron (🫕 emoji) and one shelf per slot of the chosen sentence's template (e.g. SUBJ shelf, VERB shelf, PLACE shelf), each shelf holding 3 ingredient bottles = pictures (the correct word + 2 distractors fitting the slot). The prompt is the sentence SPOKEN (and shown in mode 0 only); she taps one bottle per shelf; when every shelf has a choice the cauldron bubbles: all correct → green glow, bubbles, the sentence spoken, `onResult('correct')` after 1200 ms; any wrong → the cauldron fizzles (grey puff), wrong bottles dim, the right ones glow and the sentence is spoken, "Next" → `onResult('wrong')`. Literal tokens ("The", "is", "in the") are shown as fixed labels between shelves so the structure is visible.
- Eligible: pattern items whose templates all have ≥ 2 slots (same rule as sentence-pick); dropped without audio.

### B8 `detective` — Detective (pattern items of level ≥ 6 with a VERB slot)
- "Find the one who is sleeping in the car." A scene of 6 character tiles (`.suspect`, ≥ 120 px): each tile is a composed cue — subject picture + verb badge (+ place badge when the template has PLACE). Exactly one matches the spoken sentence; the others differ in at least one of subject / verb / place. The sentence is spoken on mount (not shown in modes 1–2; shown in mode 0). Tap: right → magnifier 🔍 sparkle, `onResult('correct')`; wrong → tile dims, right one glows and the sentence is spoken again, tap it → `onResult('wrong')`. Hebrew for the hint: the sentence's `he`.
- Eligible: pattern items whose templates have a VERB slot and ≥ 2 slots (p5, p6, p7, p9a, p9b); dropped without audio.

### B9 `stones` — Story stepping stones (past-tense pattern items: p7, p9-yesterday)
- Three pictures in a row at the top (a tiny story: same subject, three different verbs/places from the same template, e.g. "Yesterday the dog walked in the park / waved on the beach / slept in the room"); three sentence tiles shuffled below; a river with three stones; she taps tiles in picture order to place them on the stones (tap a placed tile to take it back). Check when all three are placed: right → the companion hops across (CSS), `onResult('correct')`; wrong → splash (CSS), the wrong stones shake, the correct order is revealed with glow and spoken, "Next" → `onResult('wrong')`. Reuse `tile-order.ts`.
- Eligible: pattern items whose templates use `{VERB+ed}`.

### B10 `planner` — Day planner (level-8 day items)
- A week strip of 7 calendar cards (`cal:1`..`cal:7`, ≥ 96 px wide). The sentence "On Tuesday I swim." is spoken (shown in mode 0). A verb picture (the spoken verb) sits below; she taps the day card it belongs on (tap, not drag). Right → the picture jumps onto the card with sparkle, `onResult('correct')`; wrong → the tapped card shakes, the right card glows and the sentence is repeated, tap it → `onResult('wrong')`. The target item is the DAY word; the verb comes from the seen verbs allowed by p8 (`excludeIds` respected).
- Eligible: word items tagged `day`; dropped without audio.

## Engine notes
- `GameId` union grows by 8; `gamesFor` returns the eligible list per kind with the tag/level rules above; hangman cap and adjacency rules unchanged; the "different game than the item's previous slot, least used" alternation covers the new variety.
- `task-builder.ts` gets one builder per game; shared helpers for "N seen distractors of the same pos/level" and "sentence from template with one slot changed" already exist (`sentencePick`) — reuse them.
- Round passes `companionKind` into `GameView` → games (optional prop); dev route defaults: feed `cat`, memory `dog`, type-word `spell:cat`, parrot `cat`, potion `p5-can`, detective `p6-is-ing`, stones `p7-yesterday`, planner `monday`.
- Tests: pure helpers (memory, sequence, tile-order reuse); task-builder per game (right counts, exactly one correct, no unseen correct answers, distractors differ, Hebrew strings); scheduler eligibility (each game only for its kinds/tags; audio-only games dropped without audio); render tests per component (prompt elements present, no sentence text shown in modes 1–2 where specified, no "Game over"); content tests (every level lists all games).
- Spec: add the eight games under "Mini-games" and mark them delivered.

## Out of scope
Drag-and-drop interactions (tap-to-place everywhere), speech recognition (Echo), new vocabulary.
