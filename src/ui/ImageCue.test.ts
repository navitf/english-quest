import { describe, expect, it } from 'vitest';
import { h } from 'preact';
import { render } from 'preact-render-to-string';
import { ImageCue } from './ImageCue';

const src = (image: string) => `/img/${image.replace('emoji:', '')}.svg`;
const html = (cue: Parameters<typeof ImageCue>[0]['cue']) =>
  render(h(ImageCue, { cue, size: 90, src }));

describe('ImageCue', () => {
  it('plain emoji renders img with empty alt', () => {
    const out = html({ image: 'emoji:1f408' });
    expect(out).toContain('<img');
    // SSR serialises an empty alt as a bare attribute
    expect(out).toMatch(/ alt(="")?[ />]/);
    expect(out).toContain('src="/img/1f408.svg"');
  });
  it('tinted emoji renders a mask with the tint', () => {
    const out = html({ image: 'emoji:1f408', tint: '#111111' });
    expect(out).not.toContain('<img');
    expect(out).toContain('mask-image:url(/img/1f408.svg)');
    expect(out).toContain('-webkit-mask-image:url(/img/1f408.svg)');
    expect(out).toMatch(/background:\s*#111111/);
    expect(out).toContain('#e9eee7');
    // outline on a wrapper around the masked silhouette (I8)
    expect(out).toContain('filter:drop-shadow(0 0 2px #0006)');
    expect(out.indexOf('filter:')).toBeLessThan(out.indexOf('mask-image'));
  });
  it('swatch renders the color and no img', () => {
    const out = html({ image: 'swatch:#d62828' });
    expect(out).not.toContain('<img');
    expect(out).toContain('#d62828');
    expect(out).toContain('2px solid #0003');
  });
  it('count renders that many copies', () => {
    const out = html({ image: 'emoji:1f34e', count: 3 });
    expect(out.match(/<img/g)).toHaveLength(3);
  });
  it('cal:3 renders a calendar card with the number and no letters or img', () => {
    const out = html({ image: 'cal:3' });
    expect(out).not.toContain('<img');
    expect(out).toContain('>3<');
    const text = out.replace(/<[^>]*>/g, '');
    expect(text).toBe('3');
    expect(out).toContain('class="cal-card"');
  });
});
