import type { Cue } from '../engine/types';

interface Props {
  cue: Cue;
  size: number;
  src: (image: string) => string;
}

const GAP = 6;
/** Subtle outline so pale tints (yellow, pink) stay readable on the light card. */
export const TINT_OUTLINE = 'drop-shadow(0 0 2px #0006)';

/** A badge is this fraction of the main picture's size. */
export const BADGE_SCALE = 0.35;
const MAX_BADGES = 2;

export function ImageCue({ cue, size, src }: Props) {
  if (cue.badges && cue.badges.length > 0) {
    const b = Math.round(size * BADGE_SCALE);
    return (
      <div style={{ position: 'relative', width: `${size}px`, flex: 'none' }}>
        <ImageCue cue={{ ...cue, badges: undefined }} size={size} src={src} />
        <span
          class="cue-badges"
          style={{ position: 'absolute', right: 0, bottom: 0, display: 'flex', gap: '2px', pointerEvents: 'none' }}
        >
          {cue.badges.slice(0, MAX_BADGES).map((image, i) => (
            <span
              key={i}
              class="cue-badge"
              style={{ display: 'inline-flex', borderRadius: '50%', background: '#fff', boxShadow: '0 1px 4px #0004', padding: '2px' }}
            >
              <ImageCue cue={{ image }} size={b} src={src} />
            </span>
          ))}
        </span>
      </div>
    );
  }

  const count = cue.count ?? 1;
  const item = Math.floor((size - GAP * (count - 1)) / count);
  const box = { width: `${item}px`, height: `${item}px`, flex: 'none' } as const;

  const one = (i: number) => {
    if (cue.image.startsWith('cal:')) {
      // A wall-calendar page: the number is the clue (יום ראשון = day 1 = Sunday … שבת = 7). No letters.
      const r = Math.round(item * 0.16);
      return (
        <span
          key={i}
          class="cal-card"
          style={{
            ...box,
            display: 'inline-flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
            borderRadius: `${r}px`,
            background: '#fff',
            border: '2px solid #0002',
            boxShadow: '0 3px 0 #0001',
            overflow: 'hidden',
          }}
        >
          <span style={{ flex: 'none', height: `${Math.round(item * 0.24)}px`, background: '#e63946' }} />
          <span
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'Fredoka, Nunito, system-ui, sans-serif',
              fontWeight: 600,
              fontSize: `${Math.round(item * 0.52)}px`,
              lineHeight: 1,
              color: '#2b2d42',
            }}
          >
            {cue.image.slice('cal:'.length)}
          </span>
        </span>
      );
    }
    if (cue.image.startsWith('swatch:')) {
      return (
        <span
          key={i}
          style={{
            ...box,
            display: 'inline-block',
            borderRadius: `${Math.round(item * 0.2)}px`,
            background: cue.image.slice('swatch:'.length),
            border: '2px solid #0003',
            boxSizing: 'border-box',
          }}
        />
      );
    }
    const url = src(cue.image);
    if (cue.tint) {
      const mask = `url(${url})`;
      return (
        <span
          key={i}
          style={{
            ...box,
            display: 'inline-flex',
            borderRadius: `${Math.round(item * 0.2)}px`,
            background: '#e9eee7',
          }}
        >
          {/* The outline sits on a wrapper: a filter on the masked element itself would be masked away. */}
          <span style={{ display: 'flex', width: '100%', height: '100%', filter: TINT_OUTLINE }}>
            <span
              style={{
                width: '100%',
                height: '100%',
                background: cue.tint,
                maskImage: mask,
                WebkitMaskImage: mask,
                maskSize: 'contain',
                WebkitMaskSize: 'contain',
                maskRepeat: 'no-repeat',
                WebkitMaskRepeat: 'no-repeat',
                maskPosition: 'center',
                WebkitMaskPosition: 'center',
              }}
            />
          </span>
        </span>
      );
    }
    return <img key={i} src={url} alt="" style={box} draggable={false} />;
  };

  return (
    <div
      style={{ display: 'flex', gap: `${GAP}px`, alignItems: 'center', justifyContent: 'center', width: `${size}px` }}
    >
      {Array.from({ length: count }, (_, i) => one(i))}
    </div>
  );
}
