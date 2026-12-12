import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { getAllArticles } from '@/data/ratgeber/articles';
import type { RatgeberIllustration } from '@/types/ratgeber';

const PUBLIC = path.resolve(process.cwd(), 'public');

function allIllustrations(): { slug: string; ill: RatgeberIllustration }[] {
  const out: { slug: string; ill: RatgeberIllustration }[] = [];
  for (const a of getAllArticles()) {
    if (a.coverIllustration) out.push({ slug: a.slug, ill: a.coverIllustration });
    for (const s of a.sections) if (s.illustration) out.push({ slug: a.slug, ill: s.illustration });
  }
  return out;
}

describe('Ratgeber images', () => {
  it('every referenced image exists in /public, is not empty and has German alt text', () => {
    for (const { slug, ill } of allIllustrations()) {
      expect(ill.src.startsWith('/images/ratgeber/'), `${slug}: ${ill.src}`).toBe(true);
      const file = path.join(PUBLIC, ill.src);
      expect(fs.existsSync(file), `${slug}: missing ${ill.src}`).toBe(true);
      const size = fs.statSync(file).size;
      expect(size, `${slug}: ${ill.src} is empty`).toBeGreaterThan(1000);
      // Photos as WebP stay small enough for fast pages
      if (ill.src.endsWith('.webp')) expect(size, `${slug}: ${ill.src} > 250 KB`).toBeLessThan(250 * 1024);
      expect(ill.alt.length, `${slug}: alt text too short`).toBeGreaterThan(20);
      expect(ill.width && ill.height, `${slug}: width/height missing`).toBeTruthy();
    }
  });
});
