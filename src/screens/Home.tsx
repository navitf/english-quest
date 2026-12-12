import { useEffect, useRef } from 'preact/hooks';
import type { AudioProvider } from '../audio/audio-provider';
import type { Content } from '../content/schema';
import { isLevelComplete, levelItemIds, SOLID } from '../engine/unlock';
import { he } from '../i18n/he';
import type { Progress } from '../storage/progress-store';
import { Button } from '../ui/Button';
import { createLongPress, type LongPress } from '../ui/long-press';
import { Room } from '../room/Room';
import { costumePrize, pagePrize, type CostumePrize } from '../room/catalog';

interface Props {
  progress: Progress;
  content: Content;
  audio: AudioProvider;
  onPlay: () => void;
  onPickTopic: (level: number) => void;
  onParentGate: () => void;
  onMoveItem: (id: string, x: number, y: number) => void;
  onColoring: () => void;
  /** Equip a costume, or null to take it off. */
  onCostume: (id: string | null) => void;
}

const PARENT_HOLD_MS = 3000;
const TOPIC_EMOJI: Record<number, string> = { 1: '🐾', 2: '🎨', 3: '🍎', 4: '👪', 5: '🏃', 6: '🚶', 7: '🌙', 8: '📅', 9: '🧩' };
export const topicEmoji = (level: number) => TOPIC_EMOJI[level] ?? '⭐';

/** Share of a topic's words and patterns that are solid, 0..1. */
export function topicProgress(progress: Progress, content: Content, level: number): number {
  const ids = levelItemIds(content, level);
  if (ids.length === 0) return 0;
  return ids.filter((id) => (progress.items[id]?.strength ?? 0) >= SOLID).length / ids.length;
}

export function Home({
  progress,
  content,
  audio,
  onPlay,
  onPickTopic,
  onParentGate,
  onMoveItem,
  onColoring,
  onCostume,
}: Props) {
  const gateCb = useRef(onParentGate);
  gateCb.current = onParentGate;
  const gate = useRef<LongPress | null>(null);
  if (!gate.current) {
    gate.current = createLongPress({ holdMs: PARENT_HOLD_MS, onTap: () => {}, onLong: () => gateCb.current() });
  }
  useEffect(() => () => gate.current?.cancel(), []);
  const hasPages = progress.unlocked.some((id) => !!pagePrize(id));
  const costumes = progress.unlocked.map(costumePrize).filter((c): c is CostumePrize => !!c);

  return (
    <div class="home">
      <div class="home-room">
        <Room
          progress={progress}
          onMove={onMoveItem}
          companionProps={{
            class: 'home-companion',
            onPointerDown: () => gate.current!.down(),
            onPointerUp: () => gate.current!.up(),
            onPointerCancel: () => gate.current!.cancel(),
            onPointerLeave: () => gate.current!.cancel(),
            onContextMenu: (e) => e.preventDefault(),
          }}
        />
      </div>
      <div class="home-side">
        <div class="topics">
          {content.levels.map((l) => {
            const selected = l.level === progress.currentLevel;
            const done = isLevelComplete(progress, content, l.level);
            const pct = Math.round(topicProgress(progress, content, l.level) * 100);
            return (
              <button
                key={l.level}
                class={`topic${selected ? ' selected' : ''}${done ? ' done' : ''}`}
                aria-pressed={selected}
                onClick={() => onPickTopic(l.level)}
              >
                <span class="topic-emoji" aria-hidden="true">{topicEmoji(l.level)}</span>
                <span class="topic-name">{l.name}</span>
                <span class="topic-bar" aria-hidden="true">
                  <span class="topic-fill" style={{ width: `${pct}%` }} />
                </span>
                {done && <span class="topic-done" aria-label="complete">✓</span>}
              </button>
            );
          })}
        </div>
        <div class="home-stars">
          <span class="home-star" aria-hidden="true">★</span>
          <span>{progress.stars}</span>
        </div>
        <Button variant="primary" class="home-play" onClick={onPlay}>
          Play
        </Button>
        {(costumes.length > 0 || hasPages) && (
          <div class="home-extras">
            {costumes.length > 0 && (
              <div class="wardrobe" role="group" aria-label="Costumes">
                {costumes.map((c) => {
                  const on = progress.costume === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      class={on ? 'wardrobe-btn on' : 'wardrobe-btn'}
                      aria-label={c.name}
                      aria-pressed={on}
                      onClick={() => onCostume(on ? null : c.id)}
                    >
                      {c.emoji}
                    </button>
                  );
                })}
              </div>
            )}
            {hasPages && (
              <Button class="home-coloring" onClick={onColoring}>
                Coloring
              </Button>
            )}
          </div>
        )}
        {!audio.available && (
          <p class="home-novoice" dir="rtl" lang="he">
            {he.noVoice}
          </p>
        )}
      </div>
    </div>
  );
}
