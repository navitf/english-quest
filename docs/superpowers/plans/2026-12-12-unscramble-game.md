# "Letters in a bag" (Unscramble) spelling game — brief

Parent request (2026-12-12): "bag of words game", clarified as the spec's **Unscramble**: the letters of one word are jumbled in a bag and she drags them into order. Second spelling game beside balloon hangman.

## Behaviour

- Spelling item (`spell:<wordId>`) task, game id `unscramble`.
- Screen: prompt bar with the word's picture (`ImageCue`, ~180 px) and a `HintButton` (tap = speak the word, hold = Hebrew); a **bag** (a soft rounded tray drawn as a bag: rounded-bottom shape, `.bag`) holding the shuffled letter tiles (≥ 64 px, Fredoka ≥ 40 px, lowercase); above it an answer row with one empty slot per letter.
- Speak the word on mount.
- Tap a bag letter → it moves to the next empty slot; tap a placed letter → it goes back to the bag (index-based so duplicate letters move the right tile). Pointer drag is NOT required (tap-to-place matches build-sentence and is reliable on tablets).
- When all slots are filled the answer is checked automatically (no Check button): correct → slots `glow sparkle`, `speak(word.en)`, `onResult('correct')` after 900 ms; wrong → wrong-position slots `shake`, after 600 ms the correct order is revealed with `glow`, spoken, and a "Next" button → `onResult('wrong')`.
- Never shows "Game over"; no buzzer; timers cleared on unmount (reuse `useTimeouts`).
- Letters are always lowercase a–z (content guarantees); the shuffled order never equals the word (rotate-by-one fallback when all permutations collide, e.g. 2 letters).

## Engine

- `GameId` gains `'unscramble'`; every level's `games` array lists it (content files + build-content validation).
- `scheduler.ts` `gamesFor`: spelling items → `['balloon-hangman', 'unscramble']` ∩ level games. Hangman cap (≤ 3 per round) unchanged; the per-round "different game than the item's previous slot" rule now alternates the two spelling games naturally. The no-adjacent-hangman rule applies to hangman only.
- `task-builder.ts`: new variant `{ game: 'unscramble'; itemId; word: Word; cue: Cue; letters: string[]; he: string }` where `letters` = shuffled `word.en.split('')` (seeded `rnd`), never in original order.
- `games/types.ts`: add the variant; `GameView.tsx` renders `Unscramble` for it; the dev `?game=unscramble` route works (default `spell:cat`).

## Files

- Create `src/games/Unscramble.tsx` (≤ 150 lines; share tile-ordering logic with `BuildSentence.tsx` by extracting a small pure helper `src/games/tile-order.ts` with `placeTile(slots, trayIndex)`, `unplaceTile(slots, slotIndex)`, `isFull(slots)`, `isCorrect(slots, answer, tiles)` — then use it in BOTH games; tests for the helper).
- Edit: `src/content/schema.ts`, `scripts/build-content.mjs`, `content/levels/*.json` (`games`), `src/engine/scheduler.ts`, `src/engine/task-builder.ts`, `src/games/types.ts`, `src/games/GameView.tsx`, `src/app.css` (`.bag`, `.bag-tile`, `.unscramble-slots`), `src/app.tsx` (dev route), `docs/superpowers/specs/2026-12-12-english-game-design.md` (mark Unscramble as delivered).

## Tests

- `tile-order.test.ts`: place fills the first empty slot; unplace returns the tile; duplicates move by index; `isCorrect` positional.
- `task-builder.test.ts`: unscramble letters are a permutation of the word and never in order (20 seeds, including a 2-letter fixture via a stub word).
- `scheduler.test.ts`: spelling items get both games; across 30 seeds both `balloon-hangman` and `unscramble` appear; hangman cap still ≤ 3.
- `games.test.tsx`: Unscramble renders `word.en.length` bag tiles and `word.en.length` empty slots, no visible letters in the slots, no "Game over".
- Existing suites stay green; `npm run build` passes.
