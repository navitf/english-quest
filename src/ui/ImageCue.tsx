import type { Cue } from '../engine/types';

interface Props {
  cue: Cue;
  size: number;
  src: (image: string) => string;
}

const GAP = 6;
/** Subtle outline so pale tints (yellow, pink) stay readable on the light card. */
export const TINT_OUTLINE = 'drop-shadow(0 0 2px #0006)';

export function ImageCue({ cue, size, src }: Props) {
  const count = cue.count ?? 1;
  const item = Math.floor((size - GAP * (count - 1)) / count);
  const box = { width: `${item}px`, height: `${item}px`, flex: 'none' } as const;

  const one = (i: number) => {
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
