import type { Content } from '../content/schema';
import type { Slot } from '../engine/scheduler';
import { sentencesFor } from '../engine/sentences';
import { wordGloss } from '../engine/task-builder';
import type { Cue } from '../engine/types';
import { useSpeakOnMount } from '../games/use-choice';
import { Button } from '../ui/Button';
import { HintButton } from '../ui/HintButton';
import { ImageCue } from '../ui/ImageCue';
import { defaultSrc } from '../ui/image-src';

export interface IntroInfo {
  cue: Cue;
  text: string;
  he: string;
  sentence: boolean;
}

/** What an introduce slot shows: the word (or spelling word), or a pattern's first sentence. */
export function introFor(slot: Slot, content: Content, seen: Set<string>): IntroInfo {
  if (slot.kind === 'pattern') {
    const pattern = content.levels.flatMap((l) => l.patterns).find((p) => p.id === slot.itemId);
    if (!pattern) throw new Error(`Unknown pattern id: ${slot.itemId}`);
    const all = sentencesFor(pattern, content, pattern.level);
    const s = all.find((x) => x.wordIds.every((id) => seen.has(id))) ?? all[0];
    if (!s) throw new Error(`No sentences for pattern: ${slot.itemId}`);
    return { cue: s.cue, text: s.text, he: s.he, sentence: true };
  }
  const id = slot.itemId.replace(/^spell:/, '');
  const word = content.levels.flatMap((l) => l.words).find((w) => w.id === id);
  if (!word) throw new Error(`Unknown word id: ${id}`);
  return { cue: { image: word.image }, text: word.en, he: wordGloss(word), sentence: false };
}

interface Props {
  info: IntroInfo;
  speak: (t: string) => void;
  onDone: () => void;
}

const noLookup = () => {};

/**
 * Meet a new word or sentence: big picture, big English, spoken once; "Got it!" moves on.
 * Peeking at the Hebrew here is free: first exposure never records a 'hint'.
 */
export function Introduce({ info, speak, onDone }: Props) {
  useSpeakOnMount(speak, info.text);
  return (
    <div class="game introduce">
      <div class="game-prompt">
        <span class={info.sentence ? 'intro-sentence' : 'intro-word'}>{info.text}</span>
        <HintButton speak={() => speak(info.text)} he={info.he} onLookup={noLookup} />
      </div>
      <div class="intro-cue">
        <ImageCue cue={info.cue} size={260} src={defaultSrc} />
      </div>
      <Button variant="primary" class="intro-done" onClick={onDone}>
        Got it!
      </Button>
    </div>
  );
}
