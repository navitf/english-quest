import content from '../content/content.json';

const lookup = new Map<string, string>();
for (const level of content.levels) {
  for (const w of level.words) {
    if (w.image.startsWith('emoji:')) lookup.set(w.image, `${import.meta.env.BASE_URL}img/${w.id}.svg`);
  }
}
for (const [code, name] of [
  ['1f431', 'cat'],
  ['1f436', 'dog'],
  ['1f430', 'bunny'],
  ['1f98a', 'fox'],
]) {
  lookup.set(`emoji:${code}`, `${import.meta.env.BASE_URL}img/companion-${name}.svg`);
}

export function defaultSrc(image: string): string {
  return lookup.get(image) ?? '';
}
export default defaultSrc;
