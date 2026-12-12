import type { PartialImgHTMLAttributes, TargetedPointerEvent } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { companionSrc } from '../screens/Welcome';
import type { Progress } from '../storage/progress-store';
import { LineArt } from '../coloring/LineArt';
import { costumePrize, defaultPosition, pagePrize, pageSrc, roomItem } from './catalog';

type CompanionProps = Pick<
  PartialImgHTMLAttributes<HTMLImageElement>,
  'class' | 'onPointerDown' | 'onPointerUp' | 'onPointerCancel' | 'onPointerLeave' | 'onContextMenu'
>;

interface Props {
  progress: Progress;
  onMove: (id: string, x: number, y: number) => void;
  /** Extra handlers for the companion image (Home uses it for the parent-gate long-press). */
  companionProps?: CompanionProps;
}

const MAX_PCT = 90;
const clamp = (v: number) => Math.round(Math.min(MAX_PCT, Math.max(0, v)) * 10) / 10;

interface Drag {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  fromX: number;
  fromY: number;
  w: number;
  h: number;
  x: number;
  y: number;
}

/** The companion's room: unlocked items and coloured pages on a soft backdrop, each draggable to a new spot. */
export function Room({ progress, onMove, companionProps }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const set = (d: Drag | null) => {
    dragRef.current = d;
    setDrag(d);
  };

  const posOf = (id: string) => {
    if (drag?.id === id) return { x: drag.x, y: drag.y };
    return progress.room[id] ?? defaultPosition(id);
  };

  const down = (id: string) => (e: TargetedPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) return;
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = posOf(id);
    set({
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      fromX: p.x,
      fromY: p.y,
      w: rect.width,
      h: rect.height,
      x: p.x,
      y: p.y,
    });
  };

  const move = (e: TargetedPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    set({
      ...d,
      x: clamp(d.fromX + ((e.clientX - d.startX) / d.w) * 100),
      y: clamp(d.fromY + ((e.clientY - d.startY) / d.h) * 100),
    });
  };

  const up = (e: TargetedPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    set(null);
    if (d.x !== d.fromX || d.y !== d.fromY) onMove(d.id, clamp(d.x), clamp(d.y));
  };

  const cancel = (e: TargetedPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) set(null);
  };

  const companion = progress.companion;
  const costume = progress.costume ? costumePrize(progress.costume) : undefined;

  return (
    <div class="room" ref={box}>
      {progress.unlocked.map((id) => {
        const item = roomItem(id);
        const page = item ? undefined : pagePrize(id);
        const fills = page ? progress.art[id] : undefined;
        if (!item && !(page && fills && Object.keys(fills).length > 0)) return null;
        const p = posOf(id);
        const base = item ? 'room-item' : 'room-frame';
        return (
          <div
            key={id}
            class={drag?.id === id ? `${base} dragging` : base}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            role="img"
            aria-label={(item ?? page)!.name}
            onPointerDown={down(id)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            onContextMenu={(e) => e.preventDefault()}
          >
            {item ? item.emoji : <LineArt src={pageSrc(page!)} fills={fills!} class="room-frame-art" />}
          </div>
        );
      })}
      {companion && (
        <div class="room-companion">
          <div class="room-companion-figure">
            <img src={companionSrc(companion.kind)} alt="" draggable={false} {...companionProps} />
            {costume && (
              <span class={`room-costume costume-${costume.anchor}`} aria-hidden="true">
                {costume.emoji}
              </span>
            )}
          </div>
          <div class="room-name">{companion.name}</div>
        </div>
      )}
    </div>
  );
}
