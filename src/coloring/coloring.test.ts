import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRIZES, type PagePrize } from '../room/catalog';
import { applyFills, regionCount, toLineArt } from './line-art';

const SAMPLE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36" onload="alert(1)">' +
  '<script>alert(2)</script>' +
  '<g fill="#F00"><path fill="#F18F26" d="M1 1h4v4z" onclick="x()"/><circle fill="#292F33" cx="5" cy="5" r=".9"/></g>' +
  '<ellipse cx="1" cy="1" rx="2" ry="1"/><rect x="0" y="0" width="2" height="2" style="fill:red"/>' +
  '<polygon points="0,0 1,1 2,0"/><polyline points="0,0 1,1"/></svg>';

describe('toLineArt', () => {
  const out = toLineArt(SAMPLE);

  it('whitens every shape, adds a stroke and an index', () => {
    const shapes = out.match(/<(path|circle|ellipse|rect|polygon|polyline)\b[^>]*>/g)!;
    expect(shapes).toHaveLength(6);
    shapes.forEach((s, i) => {
      expect(s).toContain('fill="#ffffff"');
      expect(s).toContain('stroke="#333333"');
      expect(s).toContain('stroke-width="0.6"');
      expect(s).toContain('stroke-linejoin="round"');
      expect(s).toContain(`data-i="${i}"`);
      expect(s.match(/\sfill=/g)).toHaveLength(1);
      expect(s).not.toContain('style=');
    });
    expect(out).not.toContain('#F18F26');
    expect(regionCount(out)).toBe(6);
  });

  it('strips scripts and on* handlers', () => {
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toContain('alert');
    expect(out).not.toMatch(/\son[a-z]+=/i);
  });

  it('keeps the root svg and its viewBox, sized to fill its box', () => {
    const root = out.match(/<svg\b[^>]*>/)![0];
    expect(root).toContain('viewBox="0 0 36 36"');
    expect(root).toContain('width="100%"');
    expect(root).toContain('height="100%"');
    expect(root.match(/\swidth=/g)).toHaveLength(1);
    expect(out.trim().endsWith('</svg>')).toBe(true);
  });

  it('turns every coloring page picture into at least five regions', () => {
    for (const p of PRIZES.filter((x): x is PagePrize => x.kind === 'page')) {
      const svg = readFileSync(`public/img/${p.file ?? p.wordId}.svg`, 'utf8');
      expect(regionCount(toLineArt(svg)), p.id).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('applyFills', () => {
  const art = toLineArt(SAMPLE);

  it('sets fills by data-i and leaves the rest white', () => {
    const out = applyFills(art, { '0': '#d62828', '3': '#1d4ed8' });
    const shapes = out.match(/<(path|circle|ellipse|rect|polygon|polyline)\b[^>]*>/g)!;
    expect(shapes[0]).toContain('fill="#d62828"');
    expect(shapes[1]).toContain('fill="#ffffff"');
    expect(shapes[3]).toContain('fill="#1d4ed8"');
    expect(shapes[0].match(/\sfill=/g)).toHaveLength(1);
  });

  it('ignores values that are not hex colours', () => {
    const out = applyFills(art, { '0': '"/><script>alert(1)</script>' });
    expect(out).not.toContain('<script');
    expect(out).toBe(art);
  });
});
