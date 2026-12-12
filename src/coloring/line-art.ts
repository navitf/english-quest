/**
 * Colouring-page line art from a Twemoji SVG, by plain string processing (pure; runs in node tests too).
 * Every shape becomes a white region with a dark outline and a `data-i` index; fills are applied by index.
 */

const SHAPE = /<(path|circle|ellipse|rect|polygon|polyline)\b([^>]*?)(\/?)>/gi;
const HEX = /^#[0-9a-f]{3,8}$/i;
const LINE = 'fill="#ffffff" stroke="#333333" stroke-width="0.6" stroke-linejoin="round"';

/** Removes the named attributes (and every `on*` handler) from an attribute string. */
function dropAttrs(attrs: string, names: RegExp): string {
  return attrs.replace(/\s+([\w:-]+)\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+)/g, (m, name: string) =>
    /^on/i.test(name) || names.test(name) ? '' : m,
  );
}

export function toLineArt(svgText: string): string {
  let s = svgText
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '');
  // Handlers on every remaining tag.
  s = s.replace(/<([a-zA-Z][\w:-]*)(\s[^>]*?)?(\/?)>/g, (_m, tag: string, attrs = '', close: string) => {
    return `<${tag}${dropAttrs(attrs, /^$/)}${close}>`;
  });
  let i = 0;
  s = s.replace(SHAPE, (_m, tag: string, attrs: string, close: string) => {
    const kept = dropAttrs(attrs, /^(fill|stroke|stroke-width|stroke-linejoin|style|data-i|fill-opacity|opacity)$/i);
    return `<${tag}${kept} ${LINE} data-i="${i++}"${close}>`;
  });
  s = s.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    return `<svg${dropAttrs(attrs, /^(width|height)$/i)} width="100%" height="100%">`;
  });
  return s.trim();
}

/** Number of colourable regions in line art. */
export const regionCount = (lineArt: string) => (lineArt.match(/\sdata-i="\d+"/g) ?? []).length;

/** Sets each indexed region's fill; values that are not hex colours are ignored. */
export function applyFills(lineArtSvg: string, fills: Record<string, string>): string {
  return lineArtSvg.replace(SHAPE, (m, _tag: string, attrs: string) => {
    const idx = /\sdata-i="(\d+)"/.exec(attrs)?.[1];
    const colour = idx === undefined ? undefined : fills[idx];
    if (!colour || !HEX.test(colour)) return m;
    return m.replace(/\sfill="[^"]*"/, ` fill="${colour}"`);
  });
}
