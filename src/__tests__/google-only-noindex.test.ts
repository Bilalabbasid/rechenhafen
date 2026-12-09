import { describe, it, expect } from 'vitest';
import { ALL_CALCULATORS } from '@/data/calculators';
import { getAllArticles } from '@/data/ratgeber/articles';
import { GOOGLE_NOINDEX_CALCULATORS } from '@/data/seo/google-noindex-calculators';
import { PRIORITY_CALCULATOR_SLUGS, isCalculatorIndexable } from '@/data/seo/indexable-calculators';
import { generateMetadata } from '@/app/rechner/[slug]/page';
import sitemap from '@/app/sitemap';

const meta = async (slug: string) => generateMetadata({ params: Promise.resolve({ slug }) } as never);

describe('Google-only noindex for low-demand calculators', () => {
  it('lists only live calculators, never a priority page or a page a Ratgeber article links to', () => {
    const live = new Set(ALL_CALCULATORS.filter((c) => isCalculatorIndexable(c.slug)).map((c) => c.slug));
    const linked = new Set(getAllArticles().flatMap((a) => [a.primaryCalculator.slug, ...(a.secondaryCalculators || []).map((s) => s.slug)]));
    for (const slug of GOOGLE_NOINDEX_CALCULATORS) {
      expect(live.has(slug), slug).toBe(true);
      expect(PRIORITY_CALCULATOR_SLUGS.has(slug), slug).toBe(false);
      expect(linked.has(slug), slug).toBe(false);
    }
  });

  it('tells Google noindex but keeps the general robots tag (Bing) on index', async () => {
    const slug = [...GOOGLE_NOINDEX_CALCULATORS][0];
    const m = await meta(slug);
    expect(m.robots).toMatchObject({ index: true, follow: true, googleBot: { index: false, follow: true } });
  });

  it('leaves demand pages fully indexable', async () => {
    const m = await meta('brutto-netto-rechner');
    expect(m.robots).toBeUndefined();
  });

  it('keeps the hidden pages in the sitemap for Bing', () => {
    const urls = new Set(sitemap().map((e) => e.url));
    for (const slug of GOOGLE_NOINDEX_CALCULATORS) expect(urls.has(`https://rechenhafen.de/rechner/${slug}/`), slug).toBe(true);
  });
});
