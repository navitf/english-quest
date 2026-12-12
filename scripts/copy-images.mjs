import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const content = JSON.parse(readFileSync('src/content/content.json', 'utf8'));
const jobs = [];
for (const level of content.levels)
  for (const w of level.words)
    if (w.image.startsWith('emoji:')) jobs.push([w.image.slice(6), w.id]);
for (const [code, name] of [['1f431', 'cat'], ['1f436', 'dog'], ['1f430', 'bunny'], ['1f98a', 'fox']])
  jobs.push([code, `companion-${name}`]);

mkdirSync('public/img', { recursive: true });
let failed = 0;
for (const [code, name] of jobs) {
  const out = `public/img/${name}.svg`;
  if (existsSync(out)) continue;
  const url = `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${code}.svg`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(out, await res.text());
  } catch (e) {
    console.error(`FAILED ${url}: ${e.message}`);
    failed++;
  }
}
if (failed) {
  console.error(`${failed} image(s) failed to fetch`);
  process.exit(1);
}
console.log(`images ok (${jobs.length})`);
