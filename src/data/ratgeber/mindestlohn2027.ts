import { AUTHOR_DISPLAY_NAME } from '@/config/site-owner';
import { RatgeberArticle } from '@/types/ratgeber';
import { calculateBruttoNetto } from '@/lib/calculators/steuernGehalt';
import { LEGAL_VALUES_2026 } from '@/legal/de';
import { getTaxConfig } from '@/data/regulated/tax';
import { getMinijobPeriodByYear, minijobGrenzeFromMindestlohn, WEEKS_PER_MONTH } from '@/data/regulated/minijob';
import { formatCurrency, formatNumber } from '@/lib/formatters';

// ---------------------------------------------------------------------------
// Alle Beträge in diesem Artikel werden beim Build berechnet: Brutto aus Mindestlohn × Wochenstunden × 13/3,
// Netto aus dem Brutto-Netto-Rechner der Website. WICHTIG: Der Rechner kennt bisher nur die Steuer- und
// Beitragswerte 2026 (es gibt noch keine 2027-Konfiguration). Auch die Netto-Werte für 14,60 € sind daher mit
// Lohnsteuer und Sozialversicherung 2026 gerechnet; der Artikel sagt das ausdrücklich.
// Annahmen, falls nicht anders angegeben: keine Kinder, 30 Jahre, keine Kirchensteuer,
// gesetzlich versichert mit durchschnittlichem Zusatzbeitrag.
// ---------------------------------------------------------------------------

/** Mindestlohn ab 1.1.2026 (MiLoV5, § 1 Nr. 1). */
const MINDESTLOHN_2026 = LEGAL_VALUES_2026.mindestlohnStunde.value;

/**
 * Mindestlohn ab 1.1.2027: 14,60 € brutto je Zeitstunde nach der Fünften Mindestlohnanpassungsverordnung
 * (MiLoV5) vom 5. November 2025, BGBl. 2025 I Nr. 268. Einzige Quelle ist die Zeitraumtabelle in
 * src/data/regulated/minijob.ts, damit der Wert nur an einer Stelle gepflegt wird.
 */
const MINDESTLOHN_2027 = (() => {
  const period = getMinijobPeriodByYear(2027);
  if (!period) throw new Error('Mindestlohn 2027 fehlt in MINIJOB_PERIODS (MiLoV5)');
  return period.mindestlohn;
})();

// Grenzen
const MINIJOB_2026 = LEGAL_VALUES_2026.minijobGrenze.value;
const MINIJOB_2027 = minijobGrenzeFromMindestlohn(MINDESTLOHN_2027);
const MINIJOB_2027_EXACT = (MINDESTLOHN_2027 * 130) / 3;
const MINIJOB_2027_YEAR = MINIJOB_2027 * 12;
const MINIJOB_2027_DOUBLE = MINIJOB_2027 * 2;
const MIDIJOB_OG = LEGAL_VALUES_2026.midijobObergrenze.value; // fest in § 20 Abs. 2 SGB IV, 2027 unverändert
const CONFIG_2026 = getTaxConfig('2026');
const RV_EIGENANTEIL = CONFIG_2026.minijobRvEigenanteil;
const RV_SATZ = CONFIG_2026.beitragssatzRentenversicherung;

if (getMinijobPeriodByYear(2027)?.grenze !== MINIJOB_2027) {
  throw new Error('Minijob-Grenze 2027 passt nicht zur Formel Mindestlohn × 130 / 3');
}

const eur = (n: number) => formatCurrency(n);
const eur0 = (n: number) => `${formatNumber(n, 0)} €`;
const num = (n: number, d = 2) => formatNumber(n, d);
const pct = (n: number) => `${formatNumber(n, 1)} %`;
const cents = (n: number) => Math.round(n * 100) / 100;

/** Monatsbrutto bei festem Stundenlohn: Wochenstunden × 13/3 Wochen × Stundenlohn */
const monthly = (hours: number, wage: number) => cents(hours * WEEKS_PER_MONTH * wage);

const RAISE = MINDESTLOHN_2027 - MINDESTLOHN_2026;
const RAISE_PCT = (MINDESTLOHN_2027 / MINDESTLOHN_2026 - 1) * 100;

interface NetResult {
  net: number;
  tax: number;
  sv: number;
}

function netto(monthlyGross: number, taxClass = '1', children = '0'): NetResult {
  const r = calculateBruttoNetto({
    taxYear: '2026',
    grossSalary: monthlyGross,
    period: 'month',
    taxClass,
    children,
    age: 30,
    churchTax: 'no',
    healthInsuranceType: 'statutory',
  });
  const s = (id: string) => Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
  return { net: Number(r.primary.value), tax: s('lohnsteuer') + s('solz'), sv: s('socialTotal') };
}

function einordnung2027(gross: number): string {
  if (gross <= MINIJOB_2027) return `Minijob (bis ${eur0(MINIJOB_2027)})`;
  if (gross <= MIDIJOB_OG) return 'Midijob (Übergangsbereich)';
  return 'reguläre Beschäftigung';
}

// Tabelle 1: Monatsbrutto 13,90 € vs. 14,60 €
const HOURS = [10, 20, 30, 35, 38, 40];
const BRUTTO_TABLE = HOURS.map((h) => {
  const a = monthly(h, MINDESTLOHN_2026);
  const b = monthly(h, MINDESTLOHN_2027);
  return [`${h} Std.`, eur(a), eur(b), `+ ${eur(b - a)}`, einordnung2027(b)];
});
const HOURS_MONTH_40 = 40 * WEEKS_PER_MONTH;
const FULL_2026 = monthly(40, MINDESTLOHN_2026);
const FULL_2027 = monthly(40, MINDESTLOHN_2027);
const TEN_2027 = monthly(10, MINDESTLOHN_2027);
/** Ab wie vielen Wochenstunden das Monatsbrutto 2027 über dem Übergangsbereich liegt */
const MIDIJOB_MAX_HOURS = MIDIJOB_OG / (WEEKS_PER_MONTH * MINDESTLOHN_2027);

// Tabelle 2: Vollzeit 40 Std., verschiedene Steuerklassen
const TAX_CLASSES: { label: string; tc: string; kids: string }[] = [
  { label: 'Steuerklasse I, kinderlos', tc: '1', kids: '0' },
  { label: 'Steuerklasse I, 1 Kind', tc: '1', kids: '1' },
  { label: 'Steuerklasse III, kinderlos', tc: '3', kids: '0' },
  { label: 'Steuerklasse IV, kinderlos', tc: '4', kids: '0' },
  { label: 'Steuerklasse V, kinderlos', tc: '5', kids: '0' },
];
const TC_ROWS = TAX_CLASSES.map(({ label, tc, kids }) => {
  const a = netto(FULL_2026, tc, kids);
  const b = netto(FULL_2027, tc, kids);
  return { label, a, b };
});
const TAX_CLASS_TABLE = TC_ROWS.map(({ label, a, b }) => [label, eur(a.net), eur(b.net), `+ ${eur(b.net - a.net)}`]);
const TC_I = TC_ROWS[0];
const TC_III = TC_ROWS[2];
const TC_V = TC_ROWS[4];

// Tabelle 3: Teilzeit 20 und 30 Std. (Übergangsbereich) im Vergleich zu Vollzeit, Steuerklasse I
const PART_TIME_TABLE = [20, 30, 40].map((h) => {
  const g = monthly(h, MINDESTLOHN_2027);
  const r = netto(g);
  return [`${h} Std.`, eur(g), eur(r.sv), pct((r.sv / g) * 100), eur(r.tax), eur(r.net)];
});
const PT20 = netto(monthly(20, MINDESTLOHN_2027));
const PT20_GROSS = monthly(20, MINDESTLOHN_2027);
const FULL_SV_QUOTE = (TC_I.b.sv / FULL_2027) * 100;

// Minijob
const MAX_HOURS_2026 = MINIJOB_2026 / MINDESTLOHN_2026;
const MAX_HOURS_2027 = MINIJOB_2027 / MINDESTLOHN_2027;
const LIMIT_RAISE_PCT = (MINIJOB_2027 / MINIJOB_2026 - 1) * 100;
const FIXED_HOURS = 43;
const FIXED_2026 = cents(FIXED_HOURS * MINDESTLOHN_2026);
const FIXED_2027 = cents(FIXED_HOURS * MINDESTLOHN_2027);
const FLAT_HOURS_2027 = MINIJOB_2026 / MINDESTLOHN_2027;
const MINIJOB_RV = cents(MINIJOB_2027 * RV_EIGENANTEIL);
const MINIJOB_NET = MINIJOB_2027 - MINIJOB_RV;

// Rechenbeispiel: Vollzeit, Steuerklasse I, kinderlos
const EX_A = TC_I.a;
const EX_B = TC_I.b;
const EX_GROSS_DIFF = FULL_2027 - FULL_2026;
const EX_NET_DIFF = EX_B.net - EX_A.net;

export const MINDESTLOHN_2027_ARTICLE: RatgeberArticle = {
  slug: 'mindestlohn-2027-netto',
  title: `Mindestlohn 2027: ${eur(MINDESTLOHN_2027)} – was bleibt netto, und was ändert sich für Minijobs?`,
  metaTitle: `Mindestlohn 2027: ${eur(MINDESTLOHN_2027)} brutto, netto & Minijob`,
  metaDescription: `Mindestlohn 2027 von ${eur(MINDESTLOHN_2027)}: Monatsbrutto für 10 bis 40 Stunden, Netto nach Steuerklasse, neue Minijob-Grenze ${eur0(MINIJOB_2027)} und was Minijobber jetzt prüfen.`,
  h1: `Mindestlohn 2027: ${eur(MINDESTLOHN_2027)} pro Stunde – was bleibt netto?`,
  category: 'arbeit-gehalt',
  categoryName: 'Arbeit & Gehalt',
  publishedAt: '2026-11-28',
  updatedAt: '2026-11-28',
  readingTimeMin: 8,
  coverIllustration: {
    src: '/images/ratgeber/mindestlohn-2027-netto-cover.webp',
    alt: 'Hände einer Person mit heller Schürze legen Euro-Scheine und Münzen neben ein leeres Klemmbrett mit Papier und Stift auf eine hölzerne Bäckereitheke',
    caption: 'Geleistete Arbeitsstunden und gesetzlicher Mindestlohn bestimmen den monatlichen Verdienst in vielen Branchen.',
    width: 1200,
    height: 675,
  },
  author: {
    name: AUTHOR_DISPLAY_NAME,
    role: 'RechenHafen',
  },
  summary: `Am 1. Januar 2027 steigt der gesetzliche Mindestlohn von ${eur(MINDESTLOHN_2026)} auf ${eur(MINDESTLOHN_2027)} brutto pro Stunde, das sind ${eur(RAISE)} oder ${pct(RAISE_PCT)} mehr. Festgelegt ist das in der Fünften Mindestlohnanpassungsverordnung (MiLoV5). In Vollzeit mit 40 Wochenstunden ergibt das mindestens ${eur(FULL_2027)} brutto im Monat. Netto bleiben davon in Steuerklasse I rund ${eur(EX_B.net)}. Mit dem Mindestlohn steigt automatisch die Minijob-Grenze: von ${eur0(MINIJOB_2026)} auf ${eur0(MINIJOB_2027)} im Monat. Die Netto-Werte in diesem Artikel sind mit den Steuer- und Beitragswerten 2026 gerechnet, weil die Werte für 2027 noch nicht im Rechner hinterlegt sind.`,
  keyTakeaways: [
    `Ab 1.1.2027 gilt ein Mindestlohn von ${eur(MINDESTLOHN_2027)} brutto je Zeitstunde (MiLoV5). Er gilt automatisch, auch wenn im Arbeitsvertrag noch ${eur(MINDESTLOHN_2026)} stehen.`,
    `Bei 40 Wochenstunden sind das mindestens ${eur(FULL_2027)} brutto im Monat, ${eur(EX_GROSS_DIFF)} mehr als 2026. Netto kommen davon in Steuerklasse I etwa ${eur(EX_NET_DIFF)} an.`,
    `Die Minijob-Grenze steigt auf ${eur0(MINIJOB_2027)} im Monat bzw. ${eur0(MINIJOB_2027_YEAR)} im Jahr. Zum Mindestlohn sind weiterhin gut ${num(MAX_HOURS_2027, 1)} Stunden im Monat möglich.`,
    `Wer im Minijob einen festen Monatslohn ohne Stundenanpassung hat, muss prüfen: Bei ${eur0(MINIJOB_2026)} im Monat sind 2027 nur noch ${num(FLAT_HOURS_2027, 1)} Stunden zum Mindestlohn bezahlt.`,
    `Teilzeit bis etwa ${num(MIDIJOB_MAX_HOURS, 1)} Wochenstunden liegt 2027 zum Mindestlohn im Übergangsbereich (bis ${eur0(MIDIJOB_OG)}): Dort zahlen Sie geringere Sozialabgaben.`,
    'Keinen Anspruch auf den Mindestlohn haben unter anderem Auszubildende, Pflichtpraktikanten, Jugendliche unter 18 ohne Berufsabschluss, Ehrenamtliche und Langzeitarbeitslose in den ersten sechs Monaten (§ 22 MiLoG).',
  ],
  primaryCalculator: {
    slug: 'brutto-netto-rechner',
    title: 'Netto zum Mindestlohn berechnen',
    ctaText: 'Netto vom Mindestlohn berechnen',
    description: 'Abrechnungszeitraum „Stundenlohn“ wählen, 14,60 € und Ihre Wochenstunden eingeben: Der Rechner zeigt Lohnsteuer, Sozialabgaben und Netto, auch im Übergangsbereich.',
    badge: 'Werte 2026',
  },
  secondaryCalculators: [
    {
      slug: 'minijob-rechner',
      title: 'Minijob-Rechner',
      ctaText: 'Minijob prüfen',
      description: 'Verdienst, Rentenbeitrag und Arbeitgeberabgaben im Minijob berechnen.',
    },
    {
      slug: 'midijob-rechner',
      title: 'Midijob-Rechner',
      ctaText: 'Midijob berechnen',
      description: `Ermäßigte Sozialabgaben im Übergangsbereich bis ${eur0(MIDIJOB_OG)} im Monat.`,
    },
    {
      slug: 'stundenlohnrechner',
      title: 'Stundenlohnrechner',
      ctaText: 'Stundenlohn prüfen',
      description: 'Rechnet Ihr Monatsgehalt in einen Stundenlohn um, damit Sie sehen, ob er über dem Mindestlohn liegt.',
    },
  ],
  sections: [
    {
      id: 'was-aendert-sich',
      title: 'Was sich am 1. Januar 2027 ändert',
      paragraphs: [
        `Die Mindestlohnkommission hat im Sommer 2025 eine Erhöhung in zwei Stufen beschlossen, die Bundesregierung hat sie mit der Fünften Mindestlohnanpassungsverordnung (MiLoV5) vom 5. November 2025 verbindlich gemacht: ${eur(MINDESTLOHN_2026)} ab 1. Januar 2026 und ${eur(MINDESTLOHN_2027)} ab 1. Januar 2027. Beides sind Bruttobeträge je Zeitstunde.`,
        `Sie müssen dafür nichts unternehmen. Der Anspruch ergibt sich direkt aus § 1 MiLoG. Steht im Arbeitsvertrag ein niedrigerer Stundenlohn, ist diese Vereinbarung insoweit unwirksam (§ 3 MiLoG). Ab der ersten Arbeitsstunde im Januar 2027 schuldet der Arbeitgeber ${eur(MINDESTLOHN_2027)}.`,
        'Das betrifft nicht nur Stundenlöhne. Auch wer ein festes Monatsgehalt bekommt, muss im Schnitt auf mindestens den Mindestlohn pro tatsächlich gearbeiteter Stunde kommen. Wer 2026 knapp über dem Mindestlohn lag, sollte die Januar-Abrechnung 2027 deshalb genau ansehen.',
      ],
    },
    {
      id: 'tabelle-monatsbrutto',
      title: `Tabelle: Monatsbrutto mit ${eur(MINDESTLOHN_2026)} und ${eur(MINDESTLOHN_2027)}`,
      paragraphs: [
        `In der Lohnabrechnung wird ein Monat mit 13/3 Wochen angesetzt, das sind rund ${num(WEEKS_PER_MONTH)} Wochen. Der Wert kommt daher, dass ein Quartal 13 Wochen hat und drei Monate umfasst. Er entspricht fast genau 52 Wochen geteilt durch 12 Monate. Das Monatsbrutto ist damit: Wochenstunden × 13/3 × Stundenlohn. Bei 40 Wochenstunden sind das ${num(HOURS_MONTH_40)} Stunden im Monat.`,
      ],
      table: {
        headers: ['Wochenstunden', `Brutto 2026 (${eur(MINDESTLOHN_2026)})`, `Brutto 2027 (${eur(MINDESTLOHN_2027)})`, 'Mehr pro Monat', 'Einordnung 2027'],
        rows: BRUTTO_TABLE,
      },
      callout: {
        type: 'info',
        title: '10 Stunden bleiben ein Minijob',
        text: `Die Minijob-Grenze ist so gebaut, dass 10 Wochenstunden zum Mindestlohn genau hineinpassen: ${eur(TEN_2027)} liegen 2027 unter der neuen Grenze von ${eur0(MINIJOB_2027)}. Ab ${num(MIDIJOB_MAX_HOURS, 1)} Wochenstunden liegt das Brutto über ${eur0(MIDIJOB_OG)} und damit außerhalb des Übergangsbereichs.`,
      },
    },
    {
      id: 'netto-vollzeit',
      title: 'Netto in Vollzeit: Mindestlohn 2026 und 2027 nach Steuerklasse',
      paragraphs: [
        `Die Tabelle zeigt das Netto bei 40 Wochenstunden, also ${eur(FULL_2026)} brutto (2026) und ${eur(FULL_2027)} brutto (2027). Annahmen: 30 Jahre, keine Kirchensteuer, gesetzlich versichert mit durchschnittlichem Zusatzbeitrag.`,
        'Steuerklasse IV führt beim Lohnsteuerabzug zum gleichen Ergebnis wie Klasse I. Ein Kind senkt vor allem den Pflegebeitrag, weil der Kinderlosenzuschlag entfällt; das Kindergeld kommt getrennt vom Lohn dazu.',
        'Wichtig: Beide Spalten sind mit den Steuer- und Beitragswerten 2026 gerechnet. Für 2027 ändern sich Grundfreibetrag, Beitragssätze und Beitragsbemessungsgrenzen. Diese Werte sind im Rechner noch nicht hinterlegt, daher weicht das tatsächliche Netto 2027 leicht von der Tabelle ab.',
      ],
      table: {
        headers: ['Steuerklasse', 'Netto 2026', 'Netto 2027 (Werte 2026)', 'Mehr netto'],
        rows: TAX_CLASS_TABLE,
      },
      callout: {
        type: 'warning',
        title: 'Steuerklasse V: hohe Abzüge auf dem Lohnzettel',
        text: `In Klasse V bleiben bei ${eur(FULL_2027)} brutto nur ${eur(TC_V.b.net)}, in Klasse III sind es ${eur(TC_III.b.net)}. Bei Ehepaaren gleicht die gemeinsame Steuererklärung das aus. Entscheidend ist die Jahressteuer des Paares, nicht der monatliche Abzug.`,
      },
    },
    {
      id: 'teilzeit-midijob',
      title: 'Teilzeit zum Mindestlohn: der Übergangsbereich',
      paragraphs: [
        `Verdienen Sie mehr als ${eur0(MINIJOB_2027)}, aber höchstens ${eur0(MIDIJOB_OG)} im Monat, liegen Sie im Übergangsbereich (Midijob, § 20 Abs. 2 SGB IV). Ihre Sozialabgaben werden dann nicht vom vollen Brutto berechnet, sondern von einer reduzierten Bemessungsgrundlage. Direkt über der Minijob-Grenze zahlen Sie fast nichts, bis ${eur0(MIDIJOB_OG)} steigt Ihr Anteil gleitend auf den vollen Satz. Ihre Rentenansprüche werden trotzdem aus dem vollen Brutto berechnet.`,
        `Mit dem Mindestlohn steigt 2027 auch die untere Grenze des Übergangsbereichs: Er beginnt künftig über ${eur0(MINIJOB_2027)}. Die obere Grenze von ${eur0(MIDIJOB_OG)} steht fest im Gesetz und bleibt gleich. Die Lohnsteuer wird im Übergangsbereich ganz normal vom vollen Brutto berechnet.`,
        `Die Tabelle zeigt Steuerklasse I, kinderlos, mit ${eur(MINDESTLOHN_2027)} Stundenlohn. Gerechnet mit den Werten 2026, also auch mit der Untergrenze von ${eur0(MINIJOB_2026)} und dem Faktor F für 2026. Für 2027 werden Untergrenze und Faktor F neu festgelegt, die Abgaben im Übergangsbereich fallen daher etwas anders aus.`,
      ],
      table: {
        headers: ['Wochenstunden', 'Brutto 2027', 'Sozialabgaben', 'Abgabenquote', 'Lohnsteuer + Soli', 'Netto'],
        rows: PART_TIME_TABLE,
      },
      callout: {
        type: 'tip',
        title: 'Was der Übergangsbereich bringt',
        text: `Bei 20 Wochenstunden zahlen Sie ${pct((PT20.sv / PT20_GROSS) * 100)} Sozialabgaben, in Vollzeit sind es ${pct(FULL_SV_QUOTE)}. Von ${eur(PT20_GROSS)} brutto bleiben so ${eur(PT20.net)} netto.`,
      },
    },
    {
      id: 'minijob-2027',
      title: `Minijob 2027: neue Grenze ${eur0(MINIJOB_2027)}`,
      paragraphs: [
        `Die Minijob-Grenze ist seit Oktober 2022 an den Mindestlohn gekoppelt (§ 8 Abs. 1a SGB IV): Mindestlohn × 130 ÷ 3, auf volle Euro aufgerundet. Für 2027 ergibt das ${eur(MINDESTLOHN_2027)} × 130 ÷ 3 = ${eur(MINIJOB_2027_EXACT)}, aufgerundet ${eur0(MINIJOB_2027)}. 2026 waren es ${eur0(MINIJOB_2026)}.`,
        `Zum Mindestlohn können Sie 2027 bis zu ${num(MAX_HOURS_2027)} Stunden im Monat arbeiten (${eur0(MINIJOB_2027)} ÷ ${eur(MINDESTLOHN_2027)}). 2026 waren es ${num(MAX_HOURS_2026)} Stunden (${eur0(MINIJOB_2026)} ÷ ${eur(MINDESTLOHN_2026)}). Die Stundenzahl bleibt also praktisch gleich, weil Grenze und Mindestlohn im gleichen Verhältnis steigen.`,
        `Netto ändert sich im Minijob wenig: Sie zahlen nur den Eigenanteil zur Rentenversicherung von ${pct(RV_EIGENANTEIL * 100)}, wenn Sie sich nicht davon befreien lassen. Bei ${eur0(MINIJOB_2027)} sind das ${eur(MINIJOB_RV)}, es bleiben ${eur(MINIJOB_NET)}. Gerechnet mit dem Rentenbeitragssatz 2026 von ${pct(RV_SATZ * 100)}. Die Pauschalsteuer trägt in der Regel der Arbeitgeber.`,
      ],
      subsections: [
        {
          title: 'Feste Stunden: Der Lohn steigt automatisch',
          paragraphs: [
            `Haben Sie feste Stunden zum Mindestlohn vereinbart, steigt Ihr Verdienst im Januar automatisch. Beispiel: ${FIXED_HOURS} Stunden im Monat ergeben 2026 ${eur(FIXED_2026)} und 2027 ${eur(FIXED_2027)}. Beides liegt unter der jeweiligen Grenze. Kritisch wird es, wenn Ihr Stundenlohn über dem Mindestlohn liegt und zum Jahreswechsel stärker steigt als die Grenze (plus ${pct(LIMIT_RAISE_PCT)}), oder wenn Sie zusätzliche Stunden übernehmen. Dann sollten Arbeitgeber und Minijobber die Stunden nachrechnen.`,
          ],
        },
        {
          title: 'Fester Monatslohn: Stunden prüfen',
          paragraphs: [
            `Anders ist es bei einer Monatspauschale, etwa „${eur0(MINIJOB_2026)} im Monat“. Bleibt der Betrag 2027 gleich, sind damit nur noch ${num(FLAT_HOURS_2027)} Stunden zum Mindestlohn bezahlt (${eur0(MINIJOB_2026)} ÷ ${eur(MINDESTLOHN_2027)}). Arbeiten Sie mehr, liegt Ihr Stundenlohn unter dem Mindestlohn. Entweder steigt dann der Lohn (bis höchstens ${eur0(MINIJOB_2027)}) oder die Stunden werden reduziert.`,
          ],
        },
        {
          title: 'Jahresbetrachtung und unvorhersehbares Überschreiten',
          paragraphs: [
            `Ob ein Minijob vorliegt, wird vorausschauend für zwölf Monate beurteilt. Schwankt der Lohn, darf der Verdienst im Jahr ${eur0(MINIJOB_2027_YEAR)} (12 × ${eur0(MINIJOB_2027)}) nicht übersteigen. Regelmäßige Einmalzahlungen wie Weihnachtsgeld zählen mit.`,
            `Ein unvorhersehbares Überschreiten, zum Beispiel durch eine Krankheitsvertretung, schadet nach § 8 Abs. 1b SGB IV nicht, wenn es in höchstens zwei Kalendermonaten innerhalb eines Zeitjahres vorkommt und der Verdienst in diesen Monaten die Grenze um höchstens ihren eigenen Betrag übersteigt. 2027 heißt das: höchstens ${eur0(MINIJOB_2027_DOUBLE)} in einem solchen Monat. Geplante Mehrarbeit oder dauerhaft mehr Stunden fallen nicht darunter.`,
          ],
        },
      ],
    },
    {
      id: 'wer-keinen-mindestlohn',
      title: 'Wer keinen Anspruch auf den Mindestlohn hat',
      paragraphs: [
        'Der Mindestlohn gilt für fast alle Arbeitnehmerinnen und Arbeitnehmer, auch für Minijobber, Teilzeitkräfte, Werkstudenten, Rentner und Saisonkräfte. § 22 MiLoG nimmt einige Gruppen aus:',
        '**Auszubildende:** Für sie gilt stattdessen die Mindestausbildungsvergütung nach § 17 BBiG.',
        '**Praktikantinnen und Praktikanten** im Pflichtpraktikum nach Schul-, Ausbildungs- oder Studienordnung sowie in freiwilligen Praktika zur Orientierung oder studienbegleitend bis zu drei Monaten, außerdem in Einstiegsqualifizierung und Berufsausbildungsvorbereitung.',
        '**Kinder und Jugendliche unter 18 Jahren** ohne abgeschlossene Berufsausbildung, außerdem **ehrenamtlich Tätige**.',
        '**Langzeitarbeitslose**, die unmittelbar vorher mindestens ein Jahr arbeitslos waren, für die ersten sechs Monate der neuen Beschäftigung.',
        'Wer als Praktikant gilt, hängt nach § 22 Abs. 1 MiLoG von der tatsächlichen Ausgestaltung ab, nicht von der Bezeichnung im Vertrag. Ein „Praktikum“, das in Wahrheit ein normaler Job ist, muss mit dem Mindestlohn bezahlt werden.',
      ],
    },
  ],
  workedExample: {
    title: `Rechenbeispiel: Vollzeit zum Mindestlohn ${eur(MINDESTLOHN_2027)}`,
    scenario: `Angestellter, 40 Wochenstunden zum Mindestlohn, Steuerklasse I, keine Kinder, 30 Jahre, keine Kirchensteuer, gesetzlich versichert. Netto mit den Steuer- und Beitragswerten 2026 gerechnet.`,
    formula: 'Monatsbrutto = Wochenstunden × 13/3 × Stundenlohn',
    steps: [
      {
        label: 'Schritt 1: Stunden im Monat',
        calculation: `40 Wochenstunden × 13/3 = ${num(HOURS_MONTH_40)} Stunden`,
        note: '13 Wochen pro Quartal geteilt durch 3 Monate.',
      },
      {
        label: 'Schritt 2: Monatsbrutto',
        calculation: `${num(HOURS_MONTH_40)} Stunden × ${eur(MINDESTLOHN_2027)} = ${eur(FULL_2027)}`,
        note: `2026 waren es ${eur(FULL_2026)}, also ${eur(EX_GROSS_DIFF)} weniger.`,
      },
      {
        label: 'Schritt 3: Abzüge',
        calculation: `Sozialabgaben ${eur(EX_B.sv)} + Lohnsteuer und Soli ${eur(EX_B.tax)}`,
        note: `Das Brutto liegt über ${eur0(MIDIJOB_OG)}, daher volle Arbeitnehmerbeiträge ohne Übergangsbereich.`,
      },
      {
        label: 'Schritt 4: Netto',
        calculation: `${eur(FULL_2027)} − ${eur(EX_B.sv)} − ${eur(EX_B.tax)} = ${eur(EX_B.net)}`,
      },
      {
        label: 'Schritt 5: Vergleich mit 2026',
        calculation: `${eur(EX_B.net)} − ${eur(EX_A.net)} = ${eur(EX_NET_DIFF)} mehr netto`,
        note: `Das sind ${pct((EX_NET_DIFF / EX_GROSS_DIFF) * 100)} der Bruttoerhöhung.`,
      },
    ],
    resultSummary: `Mit ${eur(MINDESTLOHN_2027)} pro Stunde kommen in Vollzeit rund ${eur(EX_B.net)} netto im Monat an, ${eur(EX_NET_DIFF)} mehr als 2026. Weil 2027 Grundfreibetrag und Beitragssätze neu festgelegt werden, kann das tatsächliche Netto um einige Euro abweichen.`,
  },
  commonMistakes: [
    {
      mistake: 'Das Monatsbrutto mit 4 Wochen statt mit 13/3 Wochen berechnen.',
      correction: `40 × 4 × ${eur(MINDESTLOHN_2027)} ergibt nur ${eur(cents(40 * 4 * MINDESTLOHN_2027))}. Richtig sind ${eur(FULL_2027)}. Wer mit 4 Wochen rechnet, hält einen zu niedrigen Monatslohn für ausreichend.`,
    },
    {
      mistake: 'Im Minijob mit fester Monatspauschale nichts ändern.',
      correction: `Bleibt die Pauschale bei ${eur0(MINIJOB_2026)}, sind 2027 nur ${num(FLAT_HOURS_2027)} Stunden zum Mindestlohn bezahlt. Stunden kürzen oder Lohn bis ${eur0(MINIJOB_2027)} anheben.`,
    },
    {
      mistake: 'Die Erhöhung vom Brutto einfach aufs Netto übertragen.',
      correction: `Von ${eur(EX_GROSS_DIFF)} brutto mehr bleiben in Steuerklasse I nur ${eur(EX_NET_DIFF)} netto, weil auch Lohnsteuer und Sozialabgaben steigen.`,
    },
  ],
  faqs: [
    {
      question: 'Gilt der Mindestlohn 2027 auch für Minijobber?',
      answer: `Ja. Minijobber haben denselben Anspruch auf ${eur(MINDESTLOHN_2027)} pro Stunde wie alle anderen Beschäftigten. Gleichzeitig steigt die Minijob-Grenze auf ${eur0(MINIJOB_2027)}, sodass zum Mindestlohn weiter rund ${num(MAX_HOURS_2027, 1)} Stunden im Monat möglich sind.`,
    },
    {
      question: 'Muss mein Arbeitsvertrag geändert werden?',
      answer: `Nein. Der Anspruch ergibt sich direkt aus dem Mindestlohngesetz. Ein niedrigerer Stundenlohn im Vertrag ist insoweit unwirksam (§ 3 MiLoG), der Arbeitgeber muss ab Januar 2027 mindestens ${eur(MINDESTLOHN_2027)} zahlen.`,
    },
    {
      question: 'Was passiert mit meinem Midijob?',
      answer: `Der Übergangsbereich beginnt 2027 erst über ${eur0(MINIJOB_2027)} und endet weiter bei ${eur0(MIDIJOB_OG)}. Wer bisher knapp über ${eur0(MINIJOB_2026)} verdient hat, kann 2027 wieder im Minijob-Bereich liegen. Wer mit mehr als ${num(MIDIJOB_MAX_HOURS, 1)} Wochenstunden zum Mindestlohn arbeitet, liegt über ${eur0(MIDIJOB_OG)} und zahlt volle Beiträge.`,
    },
    {
      question: 'Gilt der Mindestlohn für Auszubildende?',
      answer: 'Nein. Auszubildende sind nach § 22 Abs. 3 MiLoG ausgenommen. Für sie gilt die Mindestausbildungsvergütung nach § 17 BBiG, die je Ausbildungsjahr steigt. Tarifverträge sehen oft mehr vor.',
    },
    {
      question: 'Ist der Mindestlohn brutto oder netto?',
      answer: `Brutto. ${eur(MINDESTLOHN_2027)} ist der Betrag vor Lohnsteuer und Sozialabgaben. In Vollzeit bleiben in Steuerklasse I rund ${eur(EX_B.net)} netto im Monat, gerechnet mit den Werten 2026.`,
    },
    {
      question: 'Wann steigt der Mindestlohn das nächste Mal?',
      answer: 'Die MiLoV5 legt den Mindestlohn nur bis einschließlich 2027 fest. Die Mindestlohnkommission entscheidet alle zwei Jahre über die nächste Anpassung (§ 9 MiLoG). Die Höhe ab 2028 steht noch nicht fest.',
    },
  ],
  officialSources: [
    {
      title: 'Fünfte Mindestlohnanpassungsverordnung (MiLoV5)',
      citation: `Mindestlohn ${eur(MINDESTLOHN_2026)} ab 1.1.2026 und ${eur(MINDESTLOHN_2027)} ab 1.1.2027`,
      url: 'https://www.gesetze-im-internet.de/milov5/BJNR10C0A0025.html',
    },
    {
      title: '§ 1 MiLoG',
      citation: 'Anspruch auf den Mindestlohn',
      url: 'https://www.gesetze-im-internet.de/milog/__1.html',
    },
    {
      title: '§ 3 MiLoG',
      citation: 'Unabdingbarkeit des Mindestlohns',
      url: 'https://www.gesetze-im-internet.de/milog/__3.html',
    },
    {
      title: '§ 22 MiLoG',
      citation: 'Persönlicher Anwendungsbereich (Ausnahmen)',
      url: 'https://www.gesetze-im-internet.de/milog/__22.html',
    },
    {
      title: '§ 8 SGB IV',
      citation: 'Geringfügige Beschäftigung, Geringfügigkeitsgrenze und unvorhersehbares Überschreiten',
      url: 'https://www.gesetze-im-internet.de/sgb_4/__8.html',
    },
    {
      title: '§ 20 SGB IV',
      citation: 'Übergangsbereich (Midijob)',
      url: 'https://www.gesetze-im-internet.de/sgb_4/__20.html',
    },
  ],
  relatedArticleSlugs: ['stundenlohn-aus-monatsgehalt-berechnen', 'weihnachtsgeld-netto-berechnen-2026'],
};
