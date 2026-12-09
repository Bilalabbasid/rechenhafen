import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { ALL_CALCULATORS, getCalculatorBySlug, getRelatedCalculators } from '@/data/calculators';
import { getCategoryBySlug } from '@/data/categories';
import { CalculationResult } from '@/types/calculator';
import Breadcrumbs from '@/components/calculator/Breadcrumbs';
import CalculatorRunner from '@/components/calculator/CalculatorRunner';
import FormulaBox from '@/components/calculator/FormulaBox';
import MethodologyBox from '@/components/calculator/MethodologyBox';
import FaqAccordion from '@/components/calculator/FaqAccordion';
import RelatedCalculators from '@/components/calculator/RelatedCalculators';
import PopularDateCalculators from '@/components/calculator/PopularDateCalculators';
import GasClusterLinks from '@/components/calculator/GasClusterLinks';
import DateClusterLinks from '@/components/calculator/DateClusterLinks';
import TaxBracketVisualizer from '@/components/calculator/TaxBracketVisualizer';
import AdSlot from '@/components/common/AdSlot';
import FormattedContent, { renderInlineMarkdown } from '@/components/common/FormattedContent';
import styles from '@/styles/layout.module.css';
import { ShieldCheck, Info, AlertCircle } from 'lucide-react';

import { brandedTitle, formatMetaTitle } from '@/lib/seo/title';
import { AUTHOR_DISPLAY_NAME, authorSchema } from '@/config/site-owner';
import { isCalculatorIndexable } from '@/data/seo/indexable-calculators';
import { isHiddenFromGoogle } from '@/data/seo/google-noindex-calculators';
import { isEmbeddable } from '@/data/embed';

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Regenerate each calculator page at most once a day, so date-dependent values (e.g. the Minijob limit
 * switching on 1 January, countdowns, "Stand" dates) update without a new deploy.
 */
export const revalidate = 86400;

export async function generateStaticParams() {
  return ALL_CALCULATORS.map((c) => ({
    slug: c.slug,
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const calc = getCalculatorBySlug(slug);

  if (!calc) {
    return {
      title: 'Rechner nicht gefunden',
    };
  }

  const canonicalUrl = `https://rechenhafen.de/rechner/${calc.slug}/`;
  const cleanTitle = formatMetaTitle(calc.metaTitle);

  return {
    title: brandedTitle(cleanTitle),
    description: calc.metaDescription,
    alternates: {
      canonical: canonicalUrl,
    },
    // All live calculators are indexable (policy in indexable-calculators.ts); the first guard only matters for retired slugs.
    // Low-demand calculators are hidden from Google only: googlebot gets noindex, the general robots tag (Bing) stays index.
    ...(!isCalculatorIndexable(calc.slug)
      ? { robots: { index: false, follow: true, googleBot: { index: false, follow: true } } }
      : isHiddenFromGoogle(calc.slug)
        ? { robots: { index: true, follow: true, googleBot: { index: false, follow: true } } }
        : {}),
    openGraph: {
      title: cleanTitle,
      description: calc.metaDescription,
      url: canonicalUrl,
      siteName: 'RechenHafen',
      locale: 'de_DE',
      type: 'website',
      images: [
        {
          url: 'https://rechenhafen.de/og-image.jpg',
          width: 1200,
          height: 630,
          alt: `${cleanTitle} – RechenHafen`,
          type: 'image/jpeg',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: cleanTitle,
      description: calc.metaDescription,
      images: ['https://rechenhafen.de/og-image.jpg'],
    },
  };
}

export default async function CalculatorPage({ params }: PageProps) {
  const { slug } = await params;
  const calc = getCalculatorBySlug(slug);

  if (!calc) {
    notFound();
  }

  const category = getCategoryBySlug(calc.category);
  const relatedCalculators = getRelatedCalculators(calc, 6);

  const breadcrumbs = [
    ...(category ? [{ label: category.name, href: `/${category.slug}/` }] : []),
    { label: calc.shortName || calc.name, href: `/rechner/${calc.slug}/` },
  ];

  const cleanTitle = formatMetaTitle(calc.metaTitle);
  const canonicalUrl = `https://rechenhafen.de/rechner/${calc.slug}/`;
  // Only show a "Stand" date that is actually recorded for this calculator – never an invented default.
  const lastModified =
    calc.timeSensitiveMeta?.lastVerified ||
    calc.trustMeta?.lastReviewed ||
    undefined;

  // Structured Data Graph: WebPage + WebApplication/SoftwareApplication
  const structuredDataGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: cleanTitle,
        description: calc.metaDescription,
        inLanguage: 'de-DE',
        dateModified: lastModified,
        mainEntity: {
          '@id': `${canonicalUrl}#calculator`,
        },
        about: {
          '@type': 'Thing',
          name: calc.shortName || calc.name,
        },
        author: authorSchema(),
        publisher: {
          '@type': 'Organization',
          name: 'RechenHafen',
          url: 'https://rechenhafen.de',
          logo: {
            '@type': 'ImageObject',
            url: 'https://rechenhafen.de/icon.svg',
          },
        },
      },
      {
        '@type': ['WebApplication', 'SoftwareApplication'],
        '@id': `${canonicalUrl}#calculator`,
        name: calc.name,
        description: calc.metaDescription,
        url: canonicalUrl,
        applicationCategory: 'CalculatorApplication',
        operatingSystem: 'All',
        browserRequirements: 'Erfordert aktiviertes JavaScript. Funktioniert in allen modernen Webbrowsern.',
        isAccessibleForFree: true,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
        },
        featureList: calc.formula
          ? [calc.formula, 'Interaktive Sofort-Berechnung', 'Schritt-für-Schritt Rechenweg']
          : ['Interaktive Sofort-Berechnung'],
        inLanguage: 'de-DE',
        author: {
          '@type': 'Organization',
          name: 'RechenHafen Redaktion',
          url: 'https://rechenhafen.de/ueber-uns/',
        },
        publisher: {
          '@type': 'Organization',
          name: 'RechenHafen',
          url: 'https://rechenhafen.de',
          logo: {
            '@type': 'ImageObject',
            url: 'https://rechenhafen.de/icon.svg',
          },
        },
      },
    ],
  };

  // Serverseitige Vorberechnung mit Standardwerten für 0ms LCP und CLS = 0
  const defaultInputs: Record<string, any> = {};
  for (const inp of calc.inputs) {
    defaultInputs[inp.id] = inp.defaultValue;
  }
  let initialResult: CalculationResult;
  try {
    initialResult = calc.calculate(defaultInputs);
  } catch {
    initialResult = {
      primary: { id: 'error', label: 'Fehler', value: 0, formattedValue: '-' },
      error: 'Berechnung konnte nicht initialisiert werden.',
    };
  }

  const isYMYL =
    ['steuern-gehalt', 'finanzen', 'kredit-schulden', 'wohnen-immobilien', 'gesundheit-fitness', 'familie-schwangerschaft', 'arbeit-gehalt'].includes(calc.category) ||
    ['unterhalt', 'buergergeld', 'kuendigung', 'mutterschutz', 'elterngeld'].some((term) => calc.slug.includes(term));

  return (
    <div className={styles.container}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredDataGraph).replace(/</g, '\\u003c') }}
      />

      {/* Breadcrumbs */}
      <Breadcrumbs items={breadcrumbs} />

      {/* Header section */}
      <div style={{ marginBottom: 'var(--space-6)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
          {category && (
            <Link
              href={`/${category.slug}/`}
              title={`Zur Kategorie ${category.name}`}
              style={{
                fontSize: '0.8rem',
                fontWeight: 600,
                padding: '2px 10px',
                borderRadius: 'var(--radius-full)',
                background: 'var(--color-primary-light)',
                color: 'var(--color-primary)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              {category.name}
            </Link>
          )}
          {calc.subcategory && (
            <span style={{
              fontSize: '0.8rem',
              padding: '2px 10px',
              borderRadius: 'var(--radius-full)',
              background: 'var(--color-surface-hover)',
              color: 'var(--color-text-secondary)',
            }}>
              {calc.subcategory}
            </span>
          )}
          {calc.isTimeSensitive && calc.timeSensitiveMeta && (
            <span style={{
              fontSize: '0.75rem',
              fontWeight: 500,
              padding: '2px 8px',
              borderRadius: 'var(--radius-full)',
              background: '#ecfdf5',
              color: '#065f46',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <Info size={12} /> Rechtsstand {calc.timeSensitiveMeta.year}
            </span>
          )}
        </div>

        <h1 style={{
          fontSize: 'clamp(1.4rem, 4vw, 2.25rem)',
          fontWeight: 800,
          lineHeight: 1.25,
          letterSpacing: '-0.02em',
          margin: '0 0 var(--space-3)',
          color: 'var(--color-text-primary)',
          overflowWrap: 'break-word',
          wordBreak: 'break-word',
        }}>
          {calc.h1}
        </h1>

        <p style={{
          fontSize: '1.05rem',
          lineHeight: 1.6,
          color: 'var(--color-text-secondary)',
          margin: 0,
          maxWidth: '780px'
        }}>
          {renderInlineMarkdown(calc.shortDescription)}
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: 'var(--space-3)', fontSize: '0.85rem', color: 'var(--color-text-muted)', flexWrap: 'wrap' }}>
          <span>Erstellt und gepflegt von</span>
          <Link href="/ueber-uns/" style={{ color: 'var(--color-text-primary)', fontWeight: 600, textDecoration: 'underline' }}>
            {AUTHOR_DISPLAY_NAME}
          </Link>
          {lastModified && (
            <>
              <span>•</span>
              <span>Stand: {lastModified}</span>
            </>
          )}
        </div>
      </div>

      {/* YMYL Orientierungshinweis */}
      {isYMYL && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 14px',
          background: 'var(--color-surface-hover, rgba(0,0,0,0.03))',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.85rem',
          color: 'var(--color-text-secondary)',
          margin: '0 0 var(--space-5)',
        }}>
          <AlertCircle size={16} style={{ flexShrink: 0, color: 'var(--color-primary)' }} />
          <span>
            {calc.category === 'steuern-gehalt' || calc.slug.includes('steuer') || calc.slug.includes('gehalt')
              ? 'Unverbindlicher Orientierungswert – ersetzt keine steuerliche Beratung.'
              : calc.category === 'gesundheit-fitness'
                ? 'Biometrischer Näherungswert – dient der Orientierung und ersetzt keine ärztliche Diagnose oder Beratung.'
                : calc.category === 'familie-schwangerschaft'
                  ? 'Rechnerischer Orientierungswert – ersetzt keine ärztliche oder hebammenfachliche Betreuung.'
                  : calc.category === 'finanzen' || calc.category === 'kredit-schulden'
                    ? 'Finanzmathematischer Modellwert – ersetzt keine Anlage-, Bank- oder Kreditberatung.'
                    : 'Rechtlicher bzw. rechnerischer Orientierungswert – ersetzt keine individuelle Rechtsberatung.'}
          </span>
        </div>
      )}

      {/* Main Interactive Calculator Runner mit serverseitigem Vorab-Ergebnis */}
      <CalculatorRunner
        slug={calc.slug}
        name={calc.name}
        category={calc.category}
        inputs={calc.inputs}
        initialResult={initialResult}
        isTimeSensitive={calc.isTimeSensitive}
        timeSensitiveMeta={calc.timeSensitiveMeta}
        shortDescription={calc.shortDescription}
      />

      {isEmbeddable(calc.slug) && (
        <p style={{ margin: 'var(--space-2) 0 0', fontSize: '0.85rem', textAlign: 'right' }}>
          <Link href={`/rechner-einbinden/#${calc.slug}`} style={{ color: 'var(--color-primary)' }}>
            Diesen Rechner kostenlos auf Ihrer Website einbinden →
          </Link>
        </p>
      )}

      {/* Kurzreferenz direkt unter dem Rechner (nur für Rechner mit quickReference) */}
      {calc.quickReference?.map((sec, qIdx) => (
        <section
          key={qIdx}
          style={{
            background: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: 'clamp(var(--space-4), 4vw, var(--space-6))',
            margin: 'var(--space-6) 0',
            lineHeight: 1.6,
            color: 'var(--color-text-secondary)',
            fontSize: '0.95rem',
            overflowWrap: 'break-word',
            maxWidth: '100%',
          }}
        >
          <h2 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 var(--space-3)', color: 'var(--color-text-primary)' }}>
            {sec.title}
          </h2>
          <FormattedContent content={sec.content} />
        </section>
      ))}

      {/* Progressiver Tarif- & Zonen-Visualisierer für Einkommensteuer & Grenzsteuersatz */}
      {(calc.slug === 'einkommensteuerrechner' || calc.slug === 'grenzsteuersatz-rechner') && (
        <TaxBracketVisualizer
          taxableIncome={defaultInputs.taxableIncome || 45000}
          taxYear={defaultInputs.taxYear || '2026'}
          isSplitting={defaultInputs.tariffType === 'splitting'}
        />
      )}

      {/* Formula & Explanation */}
      <FormulaBox formula={calc.formula} formulaExplanation={calc.formulaExplanation} category={calc.category} />

      {/* Methodology, Assumptions & Verifiability */}
      <MethodologyBox
        category={calc.category}
        slug={calc.slug}
        timeSensitiveMeta={calc.timeSensitiveMeta}
        trustMeta={calc.trustMeta}
        legalFootnotes={calc.legalFootnotes}
      />

      {/* Worked Example(s) */}
      {(() => {
        const renderExampleCard = (ex: any, idx?: number) => (
          <section
            key={idx ?? 0}
            aria-label={`Beispielrechnung: ${ex.title || 'Schritt für Schritt'}`}
            style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              padding: 'clamp(var(--space-4), 4vw, var(--space-6))',
              margin: 'var(--space-6) 0',
              overflowWrap: 'break-word',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-2)' }}>
              <Info size={18} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: 'var(--color-text-primary)' }}>
                {ex.title}
              </h2>
            </div>

            {/* Eingabewerte / Basis */}
            {Array.isArray(ex.inputValues) && ex.inputValues.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', margin: 'var(--space-2) 0 var(--space-3)' }}>
                {ex.inputValues.map((iv: any, iIdx: number) => (
                  <span
                    key={iIdx}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 10px',
                      background: 'var(--color-surface-hover, rgba(0,0,0,0.04))',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.85rem',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    <strong style={{ color: 'var(--color-text-primary)' }}>{iv.label}:</strong> {iv.value}
                  </span>
                ))}
              </div>
            )}

            {/* Beschreibung / Szenario */}
            {ex.description ? (
              <p style={{ fontSize: '0.95rem', lineHeight: 1.6, color: 'var(--color-text-secondary)', margin: '0 0 var(--space-3)' }}>
                {renderInlineMarkdown(ex.description)}
              </p>
            ) : null}

            {/* Rechenweg & Zubereitungsschritte */}
            {Array.isArray(ex.steps) && ex.steps.length > 0 && (
              <div style={{ margin: '0 0 var(--space-3)' }}>
                <strong style={{ display: 'block', fontSize: '0.9rem', color: 'var(--color-text-primary)', marginBottom: '6px' }}>
                  Rechenweg & Einzelschritte:
                </strong>
                <ol style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.95rem', lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
                  {ex.steps.map((step: any, sIdx: number) => (
                    <li key={sIdx} style={{ marginBottom: '4px' }}>
                      {typeof step === 'string' ? renderInlineMarkdown(step) : String(step)}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Ergebnis */}
            {(ex.resultSummary || ex.result) && (
              <div
                style={{
                  display: 'inline-block',
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-primary-light)',
                  color: 'var(--color-primary)',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                }}
              >
                Ergebnis: {ex.resultSummary || ex.result}
              </div>
            )}

            {/* Annahmen / Hinweise */}
            {(ex.assumptions || ex.notes) && (
              <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: 'var(--space-2)', fontStyle: 'italic', marginBottom: 0 }}>
                Annahme: {ex.assumptions || ex.notes}
              </p>
            )}
          </section>
        );

        if (calc.workedExamples && calc.workedExamples.length > 0) {
          return calc.workedExamples.map((ex, idx) => renderExampleCard(ex, idx));
        }
        if (calc.workedExample) {
          return renderExampleCard(calc.workedExample);
        }
        return null;
      })()}

      {/* In-Content Werbefläche mit fest reserviertem Platz (Zero CLS) */}
      <AdSlot format="in-content" slotId="calc-incontent" />

      {/* Editorial Content: Intro, Sections & Details */}
      {(calc.content?.intro || calc.content?.details || (calc.content?.sections && calc.content.sections.length > 0)) && (
        <section
          style={{
            maxWidth: 'var(--max-content-width)',
            margin: 'var(--space-8) 0',
            lineHeight: 1.7,
            color: 'var(--color-text-secondary)',
            fontSize: '0.975rem',
          }}
        >
          {calc.content.intro && (
            <FormattedContent content={calc.content.intro} style={{ marginBottom: 'var(--space-4)' }} />
          )}

          {calc.content.sections?.map((sec, sIdx) => (
            <div key={sIdx} style={{ margin: 'var(--space-6) 0' }}>
              <h2
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  margin: '0 0 var(--space-3)',
                  color: 'var(--color-text-primary)',
                }}
              >
                {sec.title}
              </h2>
              <FormattedContent content={sec.content} />
            </div>
          ))}

          {calc.content.details && (
            <FormattedContent content={calc.content.details} style={{ marginBottom: 'var(--space-4)' }} />
          )}
        </section>
      )}

      {/* Frequently Asked Questions */}
      {calc.faqs && calc.faqs.length > 0 && (
        <div style={{ maxWidth: 'var(--max-content-width)' }}>
          <FaqAccordion faqs={calc.faqs} />
        </div>
      )}

      {/* Bottom Leaderboard Werbefläche mit fest reserviertem Platz (Zero CLS) */}
      <AdSlot format="top-banner" slotId="calc-bottom" />

      {/* Passende Rechner & Ratgeber (Gas-Cluster) */}
      {['gaskostenrechner', 'gasverbrauch-kwh-m3-rechner', 'heizkostenvergleich-rechner', 'stromkostenrechner', 'oelheizung-verbrauch-rechner'].includes(calc.slug) && (
        <GasClusterLinks currentSlug={calc.slug} />
      )}

      {/* Weitere Datumsrechner (Datums-Cluster) */}
      {['dienstjubilaeum-rechner', 'alter-in-tagen', 'datum-plus-tage', 'tage-zwischen-zwei-daten'].includes(calc.slug) ? (
        <DateClusterLinks currentSlug={calc.slug} />
      ) : calc.slug === 'tage-bis-weihnachten' ? (
        <PopularDateCalculators currentSlug={calc.slug} />
      ) : null}

      {/* Related Calculators (für alle Rechner außerhalb der spezialisierten Navigations-Cluster) */}
      {!['gaskostenrechner', 'gasverbrauch-kwh-m3-rechner', 'heizkostenvergleich-rechner', 'stromkostenrechner', 'oelheizung-verbrauch-rechner', 'dienstjubilaeum-rechner', 'alter-in-tagen', 'datum-plus-tage', 'tage-zwischen-zwei-daten'].includes(calc.slug) && (
        <RelatedCalculators
          calculators={relatedCalculators}
          categoryName={category?.name}
          categorySlug={category?.slug}
          fromSlug={calc.slug}
        />
      )}
    </div>
  );
}
