import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { SITE_OWNER, encodedContactEmail, isImpressumComplete } from '@/config/site-owner';

describe('Impressum and contact address', () => {
  it('names the operator with first and last name, address and e-mail (§ 5 DDG)', () => {
    expect(isImpressumComplete()).toBe(true);
    expect(SITE_OWNER.impressum.name.trim().split(/\s+/).length).toBeGreaterThanOrEqual(2);
    expect(SITE_OWNER.impressum.city).toMatch(/\d{4,}/);
  });

  it('never renders the plain address, only the encoded one for the button', () => {
    expect(Buffer.from(encodedContactEmail(), 'base64').toString('utf-8')).toBe(SITE_OWNER.contactEmail);
    for (const p of ['impressum', 'datenschutz', 'methodik', 'ueber-uns']) {
      const src = fs.readFileSync(path.resolve(process.cwd(), 'src/app', p, 'page.tsx'), 'utf-8');
      expect(src, p).toContain('<ContactEmailButton');
      expect(src, p).not.toMatch(/mailto:|\{SITE_OWNER\.contactEmail\}|email: SITE_OWNER/);
    }
  });
});
