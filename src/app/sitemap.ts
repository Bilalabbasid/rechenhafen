import { MetadataRoute } from 'next';
import { ALL_CALCULATORS } from '@/data/calculators';
import { CATEGORIES } from '@/data/categories';
import { getAllArticles } from '@/data/ratgeber/articles';
import { isCalculatorIndexable } from '@/data/seo/indexable-calculators';
import { SITE_LAST_UPDATED } from '@/data/home';

/** Later of two ISO dates (either may be missing). */
function latestDate(a?: string, b?: string): string | undefined {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}

// Last real change of a calculator page: content (from Git, see scripts/page-content-dates.ts) or legal review
function calcLastmod(calc: (typeof ALL_CALCULATORS)[number]): string | undefined {
  return latestDate(calc.trustMeta?.lastReviewed || calc.timeSensitiveMeta?.lastVerified, calc.contentUpdatedAt);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://rechenhafen.de';
  // Stable release date of the current platform redesign
  const platformUpdateDate = new Date('2026-09-24T00:00:00.000Z');
  const newestArticleDate = new Date(
    getAllArticles().reduce((max, a) => (a.updatedAt > max ? a.updatedAt : max), '2026-09-24'),
  );

  // Statische Kernseiten
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(`${SITE_LAST_UPDATED}T00:00:00.000Z`),
    },
    {
      url: `${baseUrl}/rechner/`,
      lastModified: platformUpdateDate,
    },
    {
      url: `${baseUrl}/ratgeber/`,
      lastModified: newestArticleDate,
    },
    {
      url: `${baseUrl}/ueber-uns/`,
      lastModified: new Date('2026-11-17T00:00:00.000Z'),
    },
    {
      url: `${baseUrl}/methodik/`,
      lastModified: new Date('2026-11-28T00:00:00.000Z'),
    },
    {
      url: `${baseUrl}/impressum/`,
      lastModified: new Date('2026-11-05T00:00:00.000Z'),
    },
    {
      url: `${baseUrl}/datenschutz/`,
      lastModified: new Date('2026-11-17T00:00:00.000Z'),
    },
    {
      url: `${baseUrl}/rechner-einbinden/`,
      lastModified: new Date('2026-11-17T00:00:00.000Z'),
    },
  ];

  // 17 Kategorieseiten
  // A category page lists its calculators, so it changes whenever one of them does
  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.map((cat) => {
    const newest = ALL_CALCULATORS.filter((c) => c.category === cat.id && isCalculatorIndexable(c.slug))
      .map((c) => calcLastmod(c))
      .reduce<string | undefined>((a, b) => latestDate(a, b), undefined);
    return {
      url: `${baseUrl}/${cat.slug}/`,
      lastModified: newest ? new Date(newest) : platformUpdateDate,
    };
  });

  // Nur indexierbare Rechnerseiten (noindex-Seiten gehören nicht in die Sitemap, siehe indexable-calculators.ts)
  const calculatorPages: MetadataRoute.Sitemap = ALL_CALCULATORS.filter((calc) =>
    isCalculatorIndexable(calc.slug),
  ).map((calc) => {
    const lastRev = calcLastmod(calc);
    return {
      url: `${baseUrl}/rechner/${calc.slug}/`,
      lastModified: lastRev ? new Date(lastRev) : platformUpdateDate,
    };
  });

  // Ratgeberseiten
  const ratgeberPages: MetadataRoute.Sitemap = getAllArticles().map((article) => ({
    url: `${baseUrl}/ratgeber/${article.slug}/`,
    lastModified: new Date(article.updatedAt),
  }));

  return [...staticPages, ...categoryPages, ...calculatorPages, ...ratgeberPages];
}

