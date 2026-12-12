/**
 * Turns any generated image (PNG, JPG, WebP) into a Ratgeber cover:
 * 1200 × 675 (16:9), centre crop, WebP, saved as public/images/ratgeber/<slug>-cover.webp.
 *
 * Usage: node scripts/ratgeber-image.mjs <slug> <path-to-source-image> [--name=<suffix>]
 *   --name=<suffix>  save as <slug>-<suffix>.webp instead of <slug>-cover.webp (for in-article images)
 *
 * Prints the snippet to paste into the article (src, width, height). Uses sharp, which ships with Next.js.
 */
import sharp from 'sharp';
import { mkdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';

const [slug, source, ...rest] = process.argv.slice(2);
if (!slug || !source || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('Usage: node scripts/ratgeber-image.mjs <slug> <source-image> [--name=<suffix>]');
  process.exit(1);
}
if (!existsSync(source)) {
  console.error(`Source image not found: ${source}`);
  process.exit(1);
}
const suffix = (rest.find((a) => a.startsWith('--name=')) || '--name=cover').slice(7);
if (!/^[a-z0-9-]+$/.test(suffix)) {
  console.error('--name may only contain a-z, 0-9 and -');
  process.exit(1);
}

const WIDTH = 1200;
const HEIGHT = 675;
const dir = path.join('public', 'images', 'ratgeber');
mkdirSync(dir, { recursive: true });
const out = path.join(dir, `${slug}-${suffix}.webp`);

// Lower the quality step by step until the file is below 180 KB
let quality = 82;
for (;;) {
  await sharp(source).rotate().resize(WIDTH, HEIGHT, { fit: 'cover', position: 'attention' }).webp({ quality }).toFile(out);
  const kb = statSync(out).size / 1024;
  if (kb <= 180 || quality <= 50) {
    console.log(`Saved ${out} (${WIDTH}×${HEIGHT}, ${kb.toFixed(0)} KB, quality ${quality})`);
    break;
  }
  quality -= 8;
}
console.log(`\nsrc: '/images/ratgeber/${slug}-${suffix}.webp',\nwidth: ${WIDTH},\nheight: ${HEIGHT},`);
