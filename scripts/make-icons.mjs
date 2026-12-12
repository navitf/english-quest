// Renders the PWA PNG icons from the SVG sources: `node scripts/make-icons.mjs`.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const icons = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const jobs = [
  ['icon.svg', 'icon-192.png', 192],
  ['icon.svg', 'icon-512.png', 512],
  ['icon-maskable.svg', 'icon-maskable-512.png', 512],
];

for (const [from, to, size] of jobs) {
  await sharp(join(icons, from), { density: 384 }).resize(size, size).png().toFile(join(icons, to));
  console.log(`icons: ${to} (${size}x${size})`);
}
