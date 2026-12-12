import { AUTHOR_DISPLAY_NAME } from '@/config/site-owner';
import { RatgeberArticle } from '@/types/ratgeber';
import { calculateArbeitgeberkosten, calculateBruttoNetto, calculateSozialabgaben } from '@/lib/calculators/steuernGehalt';
import { TAX_CONFIG_2026, TAX_CONFIG_2027 } from '@/data/regulated/tax';
import { LEGAL_VALUES_2027 } from '@/legal/de';
import { formatCurrency, formatNumber } from '@/lib/formatters';

// ---------------------------------------------------------------------------
// Alle Beträge in diesem Artikel werden beim Build aus den Rechengrößen der Website (TAX_CONFIG_2026/2027,
// gespeist aus src/legal/de) und den Rechen-Engines (Sozialabgaben-, Brutto-Netto- und Arbeitgeberkosten-Rechner)
// berechnet. Rechtsstand für 2027 (Stand 11.12.2026):
//  - Rechengrößen 2027 laut Sozialversicherungs-Rechengrößenverordnung 2027 (BR-Drs. 576/26).
//  - Pflegeversicherung nach geltendem Recht: eigene Beitragsbemessungsgrenze (§ 55 Abs. 2 SGB XI → § 6 Abs. 7 SGB V)
//    und Kinderlosenzuschlag 0,6. Das Pflegeneuordnungsgesetz (BT-Drs. 21/8869) hat der Bundestag am 11.12.2026
//    beschlossen, der Bundesrat steht aus. Seine Wirkung zeigt der Artikel nur als gesonderte Vergleichsrechnung.
//  - Lohnsteuer 2027 nach geltendem Tarif (= Tarif 2026), weil das Einkommensteuerreformgesetz 2027 nicht
//    beschlossen ist (BMF-Schreiben vom 4.12.2026: Lohnsteuer ab Januar 2027 vorerst nach PAP 2026).
// Annahmen, falls nicht anders angegeben: Steuerklasse I, kinderlos, 30 Jahre, NRW (also nicht Sachsen),
// keine Kirchensteuer, gesetzlich versichert, Zusatzbeitrag 2,9 %.
// ---------------------------------------------------------------------------

const C26 = TAX_CONFIG_2026;
const C27 = TAX_CONFIG_2027;
type Year = '2026' | '2027';

/**
 * Kinderlosenzuschlag zur Pflegeversicherung nach dem Pflegeneuordnungsgesetz (BT-Drs. 21/8869, Art. 1 Nr. 48 c:
 * § 55 Abs. 3 Satz 1 SGB XI „0,6“ → „0,9“, ab 1.1.2027). Nur für die Vergleichsrechnung, nicht geltendes Recht.
 */
const PNOG_ZUSCHLAG_KINDERLOS = 0.009;
/** Nach dem Pflegeneuordnungsgesetz folgt die PV-Grenze der KV-Grenze nach § 223 Abs. 4 SGB V (Art. 1 Nr. 48 b). */
const PNOG_BBG_PV_MONAT = C27.bbgKrankenversicherungMonat;

const eur = (n: number) => formatCurrency(n);
const eur0 = (n: number) => `${formatNumber(n, 0)} €`;
/** Prozentsatz aus einer Quote, bis zu zwei Nachkommastellen (0.093 → „9,3 %“) */
const pq = (q: number) => `${formatNumber(q * 100, 2)} %`;
const pct = (n: number) => `${formatNumber(n, 1)} %`;
/** Auf Cent runden wie in der Lohnabrechnung (kleine Toleranz gegen Gleitkommafehler, z. B. 172,125 → 172,13) */
const cents = (n: number) => Math.round(n * 100 + (n >= 0 ? 1e-6 : -1e-6)) / 100;
/** Jahresbetrag aus einem monatlich auf Cent gerundeten Betrag */
const year12 = (monthly: number) => cents(monthly) * 12;
const plus = (n: number) => (Math.abs(n) < 0.005 ? '0,00 €' : `${n > 0 ? '+' : '−'} ${eur(Math.abs(n))}`);

// --- Engines -----------------------------------------------------------------
const KV_ZUSATZ_PROZENT = C27.zusatzbeitragKrankenversicherungDurchschnitt * 100; // 2,9 (2026 und 2027 gleich)
if (Math.abs(C26.zusatzbeitragKrankenversicherungDurchschnitt - C27.zusatzbeitragKrankenversicherungDurchschnitt) > 1e-9) {
  throw new Error('Der Artikel geht von gleichem Zusatzbeitrag 2026 und 2027 aus');
}

interface Sv {
  an: number;
  ag: number;
  rv: number;
  av: number;
  kv: number;
  pv: number;
}

function sv(year: Year, gross: number): Sv {
  const r = calculateSozialabgaben({ taxYear: year, monthlyGross: gross, federalState: 'other', children: '0', age: 30, kvZusatzbeitrag: KV_ZUSATZ_PROZENT });
  const s = (id: string) => Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
  return { an: Number(r.primary.value), ag: s('totalAg'), rv: s('anRv'), av: s('anAv'), kv: s('anKv'), pv: s('anPv') };
}

interface Net {
  net: number;
  tax: number;
  sv: number;
}

function netto(year: Year, gross: number): Net {
  const r = calculateBruttoNetto({
    taxYear: year,
    grossSalary: gross,
    period: 'month',
    taxClass: '1',
    children: '0',
    age: 30,
    churchTax: 'no',
    federalState: 'other',
    healthInsuranceType: 'statutory',
    kvZusatzbeitrag: KV_ZUSATZ_PROZENT,
  });
  const s = (id: string) => Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
  return { net: Number(r.primary.value), tax: s('lohnsteuer') + s('solz'), sv: s('socialTotal') };
}

const agKosten = (year: Year, gross: number) => Number(calculateArbeitgeberkosten({ taxYear: year, monthlyGross: gross }).primary.value);

// --- Grenzen -----------------------------------------------------------------
const RV26 = C26.bbgRentenversicherungMonat;
const RV27 = C27.bbgRentenversicherungMonat;
const KV26 = C26.bbgKrankenversicherungMonat;
const KV27 = C27.bbgKrankenversicherungMonat;
const PV26 = C26.bbgPflegeversicherungMonat;
const PV27 = C27.bbgPflegeversicherungMonat;
const JAEG26 = C26.jaegKrankenversicherungJahr;
const JAEG27 = C27.jaegKrankenversicherungJahr;
const JAEG27_M = C27.jaegKrankenversicherungMonat;
/** Besondere JAEG (§ 6 Abs. 7 SGB V): 2026 gleich der KV-Grenze, 2027 laut BR-Drs. 576/26 gleich der PV-Grenze nach geltendem Recht */
const JAEG_BES26 = C26.bbgKrankenversicherungJahr;
const JAEG_BES27 = LEGAL_VALUES_2027.bbgPflegeversicherungJahr?.value ?? C27.bbgPflegeversicherungJahr;
const KV_PV_GAP = KV27 - PV27;

const rise = (a: number, b: number) => (b / a - 1) * 100;

const LIMIT_TABLE: string[][] = [
  ['Renten- und Arbeitslosenversicherung', eur(RV26), eur(RV27), eur0(C26.bbgRentenversicherungJahr), eur0(C27.bbgRentenversicherungJahr), pct(rise(RV26, RV27))],
  ['Krankenversicherung', eur(KV26), eur(KV27), eur0(C26.bbgKrankenversicherungJahr), eur0(C27.bbgKrankenversicherungJahr), pct(rise(KV26, KV27))],
  ['Pflegeversicherung (geltendes Recht)', eur(PV26), eur(PV27), eur0(C26.bbgPflegeversicherungJahr), eur0(C27.bbgPflegeversicherungJahr), pct(rise(PV26, PV27))],
  ['Versicherungspflichtgrenze (JAEG)', eur(C26.jaegKrankenversicherungMonat), eur(JAEG27_M), eur0(JAEG26), eur0(JAEG27), pct(rise(JAEG26, JAEG27))],
  ['Besondere JAEG (§ 6 Abs. 7 SGB V)', eur(JAEG_BES26 / 12), eur(JAEG_BES27 / 12), eur0(JAEG_BES26), eur0(JAEG_BES27), pct(rise(JAEG_BES26, JAEG_BES27))],
];

// --- Tabellen Sozialabgaben und Netto ----------------------------------------
const GROSS = [4000, 5000, 6000, 7000, 8000, 9000, 10000];
const ROWS = GROSS.map((g) => ({ g, s26: sv('2026', g), s27: sv('2027', g), n26: netto('2026', g), n27: netto('2027', g) }));

const SV_TABLE = ROWS.map(({ g, s26, s27 }) => [eur0(g), eur(s26.an), eur(s27.an), plus(s27.an - s26.an), plus(year12(s27.an - s26.an))]);
const NET_TABLE = ROWS.map(({ g, n26, n27 }) => [eur0(g), eur(n26.net), eur(n27.net), plus(n27.net - n26.net), plus(n27.tax - n26.tax)]);

const AG_GROSS = [6000, 8000, 10000];
const AG_TABLE = AG_GROSS.map((g) => {
  const a = sv('2026', g);
  const b = sv('2027', g);
  return [eur0(g), eur(a.ag), eur(b.ag), plus(b.ag - a.ag), eur(agKosten('2026', g)), eur(agKosten('2027', g))];
});

const row = (g: number) => {
  const r = ROWS.find((x) => x.g === g);
  if (!r) throw new Error(`Zeile ${g} fehlt`);
  return r;
};
const R5 = row(5000);
const R6 = row(6000);
const R10 = row(10000);
const MAX_SV_DIFF = R10.s27.an - R10.s26.an;
const MAX_AG_DIFF = R10.s27.ag - R10.s26.ag;
const MAX_NET_DIFF = R10.n27.net - R10.n26.net;
if (Math.abs(R5.s27.an - R5.s26.an) > 0.005) throw new Error('Unter den alten Grenzen dürfen sich die Beiträge nicht ändern');

// --- Beitragssätze (Arbeitnehmeranteile) -------------------------------------
const RV_AN = C27.beitragssatzRentenversicherung / 2;
const AV_AN = C27.beitragssatzArbeitslosenversicherung / 2;
const KV_AN = (C27.beitragssatzKrankenversicherungAllgemein + C27.zusatzbeitragKrankenversicherungDurchschnitt) / 2;
const PV_AN = C27.beitragssatzPflegeversicherung / 2 + C27.pflegeZuschlagKinderlos;
const PV_AG = C27.beitragssatzPflegeversicherung / 2;

// --- Pflegeneuordnungsgesetz: Vergleichsrechnung (nicht geltendes Recht) -----
const PNOG_PV_AN_RATE = C27.beitragssatzPflegeversicherung / 2 + PNOG_ZUSCHLAG_KINDERLOS;
const PNOG_PV_MAX = cents(PNOG_BBG_PV_MONAT * PNOG_PV_AN_RATE);
const PV_MAX_NOW = cents(R10.s27.pv);
const PNOG_EXTRA_MAX = PNOG_PV_MAX - PV_MAX_NOW;
const PNOG_EXTRA_4000 = cents(4000 * (PNOG_ZUSCHLAG_KINDERLOS - C27.pflegeZuschlagKinderlos));
const PNOG_EXTRA_PARENT = cents((PNOG_BBG_PV_MONAT - PV27) * PV_AG); // Eltern zahlen keinen Zuschlag, nur höhere Grenze
if (Math.abs(PV_MAX_NOW - PV27 * PV_AN) > 0.005) throw new Error('PV-Höchstbeitrag passt nicht zur Grenze');

// --- Rechenbeispiel 9.000 € ---------------------------------------------------
const EX_G = 9000;
const EX = sv('2027', EX_G);
const EX_26 = sv('2026', EX_G);
const EX_N26 = netto('2026', EX_G);
const EX_N27 = netto('2027', EX_G);
if (Math.abs(EX.rv - RV27 * RV_AN) > 0.005 || Math.abs(EX.kv - KV27 * KV_AN) > 0.005) {
  throw new Error('Rechenbeispiel passt nicht zu den Grenzen');
}

// --- PKV-Arbeitgeberzuschuss (höchstens die Hälfte des GKV-Höchstbeitrags) ----
const KV_MAX_26 = R10.s26.kv;
const KV_MAX_27 = R10.s27.kv;
const JAEG_13 = JAEG27 / 13;
/** Beispiel-Jahresgehalt zwischen der JAEG 2026 und der JAEG 2027 (§ 6 Abs. 4 SGB V) */
const JAEG_EXAMPLE = 80000;
if (!(JAEG_EXAMPLE > JAEG26 && JAEG_EXAMPLE <= JAEG27)) throw new Error('JAEG-Beispiel liegt nicht zwischen den Grenzen');

export const BBG_2027_ARTICLE: RatgeberArticle = {
  slug: 'beitragsbemessungsgrenze-2027',
  title: `Beitragsbemessungsgrenzen 2027: Was sich für Gutverdiener ändert`,
  metaTitle: `Beitragsbemessungsgrenze 2027: Werte, Abzüge & Netto`,
  metaDescription: `Beitragsbemessungsgrenzen 2027: Rente ${eur0(RV27)}, KV ${eur0(KV27)}, PV ${eur0(PV27)} im Monat. Tabellen zu Abzügen und Netto, neue PKV-Grenze ${eur0(JAEG27)} im Jahr.`,
  h1: 'Beitragsbemessungsgrenzen 2027: Was sich für Gutverdiener ändert',
  category: 'steuern-gehalt',
  categoryName: 'Steuern & Gehalt',
  publishedAt: '2026-12-11',
  updatedAt: '2026-12-11',
  readingTimeMin: 9,
  coverIllustration: {
    src: '/images/ratgeber/beitragsbemessungsgrenze-2027-cover.webp',
    alt: 'Heller Schreibtisch mit geschlossenem weißem Briefumschlag, hellblauer Chipkarte ohne Beschriftung, silbernem Stift und Taschenrechner mit leerem Display',
    caption: 'Gehaltsabrechnung und Krankenversicherung hängen direkt von den gesetzlichen Beitragsbemessungsgrenzen ab.',
    width: 1200,
    height: 675,
  },
  author: {
    name: AUTHOR_DISPLAY_NAME,
    role: 'RechenHafen',
  },
  summary: `Am 1. Januar 2027 steigen alle Beitragsbemessungsgrenzen der Sozialversicherung: in der Renten- und Arbeitslosenversicherung von ${eur0(RV26)} auf ${eur0(RV27)} im Monat, in der Krankenversicherung von ${eur(KV26)} auf ${eur0(KV27)} und in der Pflegeversicherung auf ${eur0(PV27)}. Die Versicherungspflichtgrenze für die private Krankenversicherung steigt auf ${eur0(JAEG27)} im Jahr. Unter ${eur(KV26)} brutto im Monat ändert sich nichts, darüber steigen die Abzüge um bis zu ${eur(MAX_SV_DIFF)} im Monat.`,
  keyTakeaways: [
    `Ab 1.1.2027 werden Beiträge zur Renten- und Arbeitslosenversicherung bis ${eur0(RV27)} Monatsbrutto erhoben (bundeseinheitlich), zur Krankenversicherung bis ${eur0(KV27)} und zur Pflegeversicherung bis ${eur0(PV27)}.`,
    `Bis ${eur(KV26)} brutto im Monat ändert sich an den Sozialabgaben nichts. Ab ${eur0(RV27)} zahlen Sie ${eur(MAX_SV_DIFF)} mehr im Monat, ${eur(year12(MAX_SV_DIFF))} im Jahr. Ihr Arbeitgeber zahlt ${eur(MAX_AG_DIFF)} mehr.`,
    `Netto bleiben bei ${eur0(10000)} brutto ${eur(Math.abs(MAX_NET_DIFF))} weniger im Monat. Die Lohnsteuer 2027 ist dabei nach dem geltenden Tarif gerechnet, weil die Steuerreform 2027 noch nicht beschlossen ist.`,
    `In die private Krankenversicherung kann 2027 nur wechseln, wer regelmäßig mehr als ${eur0(JAEG27)} im Jahr verdient (${eur(JAEG27_M)} im Monat). Wer Ende 2026 aus der Versicherungspflicht ausscheiden wollte, braucht ein Entgelt über ${eur0(JAEG27)}.`,
    `Kranken- und Pflegeversicherung haben 2027 nach geltendem Recht verschiedene Grenzen. Das Pflegeneuordnungsgesetz würde die PV-Grenze auf ${eur0(PNOG_BBG_PV_MONAT)} anheben und den Kinderlosenzuschlag auf ${formatNumber(PNOG_ZUSCHLAG_KINDERLOS * 100, 1)} Prozentpunkte. Der Bundestag hat es am 11. Dezember 2026 beschlossen, der Bundesrat steht aus.`,
  ],
  primaryCalculator: {
    slug: 'brutto-netto-rechner',
    title: 'Abzüge 2027 selbst berechnen',
    ctaText: 'Netto 2027 berechnen',
    description: 'Steuerjahr 2027 wählen und Ihr Brutto eingeben: Der Rechner zeigt Renten-, Arbeitslosen-, Kranken- und Pflegebeitrag mit den neuen Grenzen, auf Wunsch auch den Arbeitgeberanteil.',
    badge: 'Grenzen 2027',
  },
  secondaryCalculators: [
    {
      slug: 'arbeitgeberkosten-rechner',
      title: 'Arbeitgeberkosten-Rechner',
      ctaText: 'Arbeitgeberkosten 2027 berechnen',
      description: 'Arbeitgeberanteile zur Sozialversicherung, Umlagen und Gesamtkosten einer Stelle mit den Grenzen 2027.',
    },
    {
      slug: 'netto-brutto-rechner',
      title: 'Netto-Brutto-Rechner',
      ctaText: 'Nötiges Brutto berechnen',
      description: 'Wie viel Brutto Sie 2027 brauchen, um Ihr bisheriges Netto zu halten.',
    },
  ],
  sections: [
    {
      id: 'tabelle-grenzen',
      title: 'Tabelle: Alle Grenzen 2026 und 2027',
      paragraphs: [
        'Die Beitragsbemessungsgrenze ist das Brutto, bis zu dem Sozialversicherungsbeiträge erhoben werden. Was darüber liegt, ist beitragsfrei. Die Grenzen folgen der Lohnentwicklung (§ 159 SGB VI): Für 2027 hat die Bundesregierung sie mit der Sozialversicherungs-Rechengrößenverordnung 2027 festgelegt (Bundesrats-Drucksache 576/26).',
        `Die Grenze der Renten- und Arbeitslosenversicherung gilt seit 2025 bundeseinheitlich, eine eigene Grenze für Ostdeutschland gibt es nicht mehr. Die Krankenversicherung steigt 2027 stärker als üblich: Das GKV-Beitragssatzstabilisierungsgesetz hebt ihre Grenze zusätzlich um ${eur0(KV_PV_GAP)} im Monat an (§ 223 Abs. 4 SGB V).`,
      ],
      table: {
        headers: ['Grenze', 'Monat 2026', 'Monat 2027', 'Jahr 2026', 'Jahr 2027', 'Anstieg'],
        rows: LIMIT_TABLE,
      },
      callout: {
        type: 'info',
        title: 'Beitragsbemessungsgrenze und Versicherungspflichtgrenze',
        text: `Die beiden Begriffe werden oft verwechselt. Die Beitragsbemessungsgrenze deckelt den Beitrag. Die Versicherungspflichtgrenze (Jahresarbeitsentgeltgrenze, JAEG) entscheidet, ob Sie gesetzlich krankenversichert sein müssen. 2027 liegt sie mit ${eur0(JAEG27)} über der Beitragsbemessungsgrenze von ${eur0(C27.bbgKrankenversicherungJahr)}.`,
      },
    },
    {
      id: 'pflegeversicherung-sonderfall',
      title: 'Sonderfall 2027: Pflege und Krankenkasse haben verschiedene Grenzen',
      paragraphs: [
        `Bisher galt für Kranken- und Pflegeversicherung dieselbe Grenze. 2027 fällt sie nach geltendem Recht auseinander: Die Pflegeversicherung folgt nach § 55 Abs. 2 SGB XI der besonderen Jahresarbeitsentgeltgrenze des § 6 Abs. 7 SGB V, 2027 also ${eur0(JAEG_BES27)} im Jahr oder ${eur0(PV27)} im Monat. Die Krankenversicherung liegt wegen der Sonderanhebung bei ${eur0(KV27)}.`,
        `Das Pflegeneuordnungsgesetz (Bundestags-Drucksache 21/8869) soll beides ab 1. Januar 2027 wieder zusammenführen: Die Pflegeversicherung soll der Grenze der Krankenversicherung folgen, also ${eur0(PNOG_BBG_PV_MONAT)}. Außerdem soll der Zuschlag für Kinderlose von ${formatNumber(C27.pflegeZuschlagKinderlos * 100, 1)} auf ${formatNumber(PNOG_ZUSCHLAG_KINDERLOS * 100, 1)} Prozentpunkte steigen.`,
        `Stand 11. Dezember 2026: Der Bundestag hat das Gesetz am 11. Dezember 2026 in namentlicher Abstimmung beschlossen, laut Bundestag mit zahlreichen Änderungen. Die Anhebung der Pflegegrenze um ${eur0(KV_PV_GAP)} im Monat und der Zuschlag von ${formatNumber(PNOG_ZUSCHLAG_KINDERLOS * 100, 1)} Prozent werden im Bericht des Bundestags weiter genannt. Abschließend befasst sich der Bundesrat, voraussichtlich am 18. Dezember 2026. Erst danach kann das Gesetz verkündet werden. Tabellen und Rechner rechnen deshalb vorerst nach geltendem Recht.`,
      ],
      callout: {
        type: 'warning',
        title: 'Was das Pflegeneuordnungsgesetz zusätzlich kosten würde',
        text: `Kinderlose mit einem Brutto ab ${eur0(PNOG_BBG_PV_MONAT)} würden ${eur(PNOG_PV_MAX)} statt ${eur(PV_MAX_NOW)} Pflegebeitrag zahlen, also ${eur(PNOG_EXTRA_MAX)} mehr im Monat zusätzlich zu den Werten unten. Bei ${eur0(4000)} brutto kostet allein der höhere Zuschlag ${eur(PNOG_EXTRA_4000)} im Monat. Eltern zahlen keinen Zuschlag; für sie wirkt nur die höhere Grenze, höchstens ${eur(PNOG_EXTRA_PARENT)} im Monat.`,
      },
    },
    {
      id: 'tabelle-sozialabgaben',
      title: 'Tabelle: Ihre Sozialabgaben 2026 und 2027',
      paragraphs: [
        `Die Tabelle zeigt die Arbeitnehmerbeiträge zu Renten-, Arbeitslosen-, Kranken- und Pflegeversicherung. Annahmen: Steuerklasse I, kinderlos, 30 Jahre, Nordrhein-Westfalen, Zusatzbeitrag ${pq(C27.zusatzbeitragKrankenversicherungDurchschnitt)}. Die Beitragssätze sind 2026 und 2027 gleich, der Unterschied kommt allein von den höheren Grenzen.`,
        `Bis ${eur0(5000)} brutto ändert sich nichts, weil Sie unter allen alten Grenzen liegen. Ab ${eur(KV26)} wirkt die neue Kranken- und Pflegegrenze, ab ${eur0(RV26)} zusätzlich die neue Rentengrenze. Ab ${eur0(RV27)} sind Sie in allen Zweigen am Höchstbeitrag, mehr als ${eur(MAX_SV_DIFF)} im Monat kann die Erhöhung also nicht kosten.`,
      ],
      table: {
        headers: ['Monatsbrutto', 'Abzüge 2026', 'Abzüge 2027', 'Mehr pro Monat', 'Mehr pro Jahr'],
        rows: SV_TABLE,
      },
      subsections: [
        {
          title: 'Auch der Arbeitgeber zahlt mehr',
          paragraphs: [
            `Renten-, Arbeitslosen- und Krankenversicherung zahlen beide Seiten je zur Hälfte, in der Pflegeversicherung trägt der Arbeitgeber ${pq(PV_AG)} ohne Kinderlosenzuschlag. Die Gesamtkosten enthalten zusätzlich Umlagen und Berufsgenossenschaft.`,
          ],
          table: {
            headers: ['Monatsbrutto', 'AG-Beiträge 2026', 'AG-Beiträge 2027', 'Differenz', 'Gesamtkosten 2026', 'Gesamtkosten 2027'],
            rows: AG_TABLE,
          },
        },
      ],
    },
    {
      id: 'netto-2027',
      title: 'Was netto bleibt: 2026 und 2027 im Vergleich',
      paragraphs: [
        `Höhere Sozialabgaben senken das Netto, aber nicht ganz im selben Umfang: Die Beiträge mindern über die Vorsorgepauschale die Lohnsteuer. Bei ${eur0(10000)} brutto zahlen Sie ${eur(MAX_SV_DIFF)} mehr Beiträge, die Lohnsteuer mit Soli sinkt um ${eur(R10.n26.tax - R10.n27.tax)}. Netto bleiben ${eur(Math.abs(MAX_NET_DIFF))} weniger.`,
        'Wichtig zur Steuer: Das Einkommensteuerreformgesetz 2027 ist noch nicht beschlossen, bis dahin gilt der Tarif 2026 weiter. Laut BMF-Schreiben vom 4. Dezember 2026 wird die Lohnsteuer ab Januar 2027 vorerst nach dem Programmablaufplan 2026 berechnet. Die Spalte 2027 rechnet deshalb mit dem Tarif 2026 und den Sozialversicherungswerten 2027. Tritt die Reform in Kraft, ändert sich das Netto 2027 noch einmal.',
      ],
      table: {
        headers: ['Monatsbrutto', 'Netto 2026', 'Netto 2027', 'Netto-Differenz', 'davon Lohnsteuer + Soli'],
        rows: NET_TABLE,
      },
      callout: {
        type: 'tip',
        title: 'Ihre eigene Januar-Abrechnung prüfen',
        text: 'Mit Kindern, Kirchensteuer oder anderem Zusatzbeitrag weichen die Werte ab. Wählen Sie im Brutto-Netto-Rechner das Steuerjahr 2027. Er rechnet die Vorsorgepauschale bereits mit den Grenzen 2027; die Januar-Abrechnung kann deshalb um wenige Euro abweichen.',
      },
    },
    {
      id: 'versicherungspflichtgrenze-pkv',
      title: `Versicherungspflichtgrenze ${eur0(JAEG27)}: Wer in die PKV wechseln kann`,
      paragraphs: [
        `Angestellte sind gesetzlich krankenversichert, solange ihr regelmäßiges Jahresarbeitsentgelt die Versicherungspflichtgrenze nicht übersteigt (§ 6 Abs. 1 Nr. 1 SGB V). 2027 sind das ${eur0(JAEG27)} im Jahr. Zum Jahresentgelt zählen das Monatsgehalt mal zwölf und regelmäßige Sonderzahlungen wie Weihnachtsgeld. Bei 13 gleichen Gehältern brauchen Sie also mehr als ${eur(JAEG_13)} im Monat.`,
        `Wer bereits beschäftigt ist und die Grenze überschreitet, wird nicht sofort frei. Die Versicherungspflicht endet mit Ablauf des Kalenderjahres, in dem die Grenze überschritten wird, aber nur, wenn das Entgelt auch über der Grenze des folgenden Jahres liegt (§ 6 Abs. 4 SGB V). Wer 2026 zum Beispiel ${eur0(JAEG_EXAMPLE)} verdient, liegt über der Grenze 2026 von ${eur0(JAEG26)}, aber unter der Grenze 2027. Er bleibt 2027 pflichtversichert. Wer eine neue Stelle mit einem Gehalt über ${eur0(JAEG27)} antritt, ist dagegen von Beginn an versicherungsfrei.`,
        `Wer schon privat versichert ist und 2027 unter die neue Grenze fällt, weil sein Gehalt langsamer steigt als die Grenze, wird wieder versicherungspflichtig. Wer allein wegen der Änderung der Grenze pflichtversichert wird, kann sich nach § 8 Abs. 1 Nr. 1 SGB V befreien lassen und in der PKV bleiben. Der Antrag muss innerhalb von drei Monaten bei einer gesetzlichen Krankenkasse gestellt werden und ist nicht widerrufbar. Ab 55 Jahren gelten Sonderregeln (§ 6 Abs. 3a SGB V).`,
        `Für Beschäftigte, die schon am 31. Dezember 2002 wegen ihres Einkommens privat versichert waren, gilt die niedrigere besondere Grenze von ${eur0(JAEG_BES27)} (§ 6 Abs. 7 SGB V).`,
      ],
      callout: {
        type: 'info',
        title: 'Höherer Zuschuss für Privatversicherte',
        text: `Der Arbeitgeberzuschuss zur PKV ist auf die Hälfte des Höchstbeitrags der gesetzlichen Krankenversicherung begrenzt (§ 257 SGB V). Mit der höheren Grenze steigt er von ${eur(KV_MAX_26)} auf höchstens ${eur(KV_MAX_27)} im Monat, dazu kommt der Zuschuss zur Pflegeversicherung.`,
      },
    },
  ],
  workedExample: {
    title: `Rechenbeispiel: Sozialabgaben 2027 bei ${eur0(EX_G)} brutto`,
    scenario: `Angestellter in Nordrhein-Westfalen, ${eur0(EX_G)} brutto im Monat, Steuerklasse I, kinderlos, 30 Jahre, gesetzlich versichert, Zusatzbeitrag ${pq(C27.zusatzbeitragKrankenversicherungDurchschnitt)}, keine Kirchensteuer.`,
    formula: 'Beitrag = min(Brutto, Beitragsbemessungsgrenze) × Arbeitnehmer-Beitragssatz',
    steps: [
      {
        label: 'Schritt 1: Rentenversicherung',
        calculation: `${eur0(RV27)} × ${pq(RV_AN)} = ${eur(EX.rv)}`,
        note: `Das Brutto liegt über der Grenze, beitragspflichtig sind nur ${eur0(RV27)}.`,
      },
      {
        label: 'Schritt 2: Arbeitslosenversicherung',
        calculation: `${eur0(RV27)} × ${pq(AV_AN)} = ${eur(EX.av)}`,
        note: 'Gleiche Grenze wie die Rentenversicherung.',
      },
      {
        label: 'Schritt 3: Krankenversicherung',
        calculation: `${eur0(KV27)} × ${pq(KV_AN)} = ${eur(EX.kv)}`,
        note: `Halber allgemeiner Beitragssatz plus halber Zusatzbeitrag.`,
      },
      {
        label: 'Schritt 4: Pflegeversicherung',
        calculation: `${eur0(PV27)} × ${pq(PV_AN)} = ${eur(EX.pv)}`,
        note: `${pq(PV_AG)} Grundanteil plus ${pq(C27.pflegeZuschlagKinderlos)} Kinderlosenzuschlag, nach geltendem Recht.`,
      },
      {
        label: 'Schritt 5: Summe und Vergleich mit 2026',
        calculation: `${eur(EX.rv)} + ${eur(EX.av)} + ${eur(EX.kv)} + ${eur(EX.pv)} = ${eur(EX.an)} (2026: ${eur(EX_26.an)})`,
        note: `${eur(EX.an - EX_26.an)} mehr Abzüge im Monat.`,
      },
      {
        label: 'Schritt 6: Netto',
        calculation: `Netto 2027 ${eur(EX_N27.net)} statt ${eur(EX_N26.net)} (2026)`,
        note: 'Lohnsteuer nach geltendem Tarif, der 2027 dem Tarif 2026 entspricht.',
      },
    ],
    resultSummary: `Bei ${eur0(EX_G)} brutto steigen die Sozialabgaben 2027 um ${eur(EX.an - EX_26.an)} auf ${eur(EX.an)} im Monat. Weil die Lohnsteuer leicht sinkt, bleiben netto ${eur(EX_N26.net - EX_N27.net)} weniger, im Jahr rund ${eur0(Math.round((EX_N26.net - EX_N27.net) * 12))}.`,
  },
  commonMistakes: [
    {
      mistake: 'Die Sozialabgaben auf das ganze Gehalt rechnen.',
      correction: `Beiträge fallen nur bis zur jeweiligen Grenze an. Bei ${eur0(10000)} brutto sind 2027 nur ${eur0(RV27)} rentenpflichtig und ${eur0(KV27)} krankenversicherungspflichtig. Die Abzüge liegen deshalb bei ${pct((R10.s27.an / 10000) * 100)} statt bei rund ${pct((R5.s27.an / 5000) * 100)} wie bei ${eur0(5000)}.`,
    },
    {
      mistake: 'Beitragsbemessungsgrenze und Versicherungspflichtgrenze verwechseln.',
      correction: `Wer mehr als ${eur0(C27.bbgKrankenversicherungJahr)} verdient, zahlt den Höchstbeitrag, darf aber deshalb noch nicht in die PKV. Dafür muss das regelmäßige Jahresentgelt über ${eur0(JAEG27)} liegen.`,
    },
    {
      mistake: 'Für Kranken- und Pflegeversicherung 2027 dieselbe Grenze ansetzen.',
      correction: `Nach geltendem Recht gelten ${eur0(KV27)} für die Krankenversicherung und ${eur0(PV27)} für die Pflegeversicherung. Erst das Pflegeneuordnungsgesetz würde beide angleichen.`,
    },
  ],
  faqs: [
    {
      question: 'Muss ich wegen der neuen Grenzen etwas tun?',
      answer: 'Nein. Der Arbeitgeber rechnet ab Januar 2027 automatisch mit den neuen Grenzen. Privatversicherte sollten prüfen, ob sie unter die neue Versicherungspflichtgrenze fallen.',
    },
    {
      question: 'Ab welchem Gehalt betrifft mich die Erhöhung?',
      answer: `Ab einem Brutto von mehr als ${eur(KV26)} im Monat. Darunter liegen Sie 2026 und 2027 unter allen Grenzen und zahlen gleich viel. Bei ${eur0(6000)} brutto sind es ${eur(R6.s27.an - R6.s26.an)} mehr im Monat, ab ${eur0(RV27)} der volle Betrag von ${eur(MAX_SV_DIFF)}.`,
    },
    {
      question: 'Bringen die höheren Rentenbeiträge auch mehr Rente?',
      answer: `Ja. Wer ${eur0(RV27)} oder mehr verdient, zahlt 2027 ${eur(R10.s27.rv - R10.s26.rv)} mehr Rentenbeitrag im Monat und erwirbt dafür mehr Entgeltpunkte. In der Kranken- und Pflegeversicherung gibt es für höhere Beiträge keine höheren Leistungen.`,
    },
    {
      question: 'Wie werden Weihnachtsgeld und Boni behandelt?',
      answer: `Einmalzahlungen sind beitragspflichtig, soweit die anteilige Jahresgrenze bis zum Auszahlungsmonat noch nicht ausgeschöpft ist (§ 23a SGB IV). Im Dezember 2027 gilt die volle Jahresgrenze, also ${eur0(C27.bbgRentenversicherungJahr)} in der Renten- und ${eur0(C27.bbgKrankenversicherungJahr)} in der Krankenversicherung.`,
    },
    {
      question: 'Gilt das Pflegeneuordnungsgesetz schon?',
      answer: `Stand 11. Dezember 2026: noch nicht. Der Bundestag hat es am 11. Dezember 2026 beschlossen, die Befassung im Bundesrat steht aus. Bis zur Verkündung gelten in der Pflegeversicherung die Grenze von ${eur0(PV27)} und ein Kinderlosenzuschlag von ${formatNumber(C27.pflegeZuschlagKinderlos * 100, 1)} Prozentpunkten.`,
    },
    {
      question: 'Steigen 2027 auch die Beitragssätze?',
      answer: `Der durchschnittliche Zusatzbeitrag bleibt bei ${pq(C27.zusatzbeitragKrankenversicherungDurchschnitt)}, die Sätze zur Renten- (${pq(C27.beitragssatzRentenversicherung)}), Arbeitslosen- (${pq(C27.beitragssatzArbeitslosenversicherung)}) und Pflegeversicherung (${pq(C27.beitragssatzPflegeversicherung)}) bleiben nach heutigem Stand gleich. Ihre eigene Krankenkasse kann einen anderen Zusatzbeitrag verlangen.`,
    },
  ],
  officialSources: [
    {
      title: 'Sozialversicherungs-Rechengrößenverordnung 2027 (BR-Drs. 576/26)',
      citation: `Beitragsbemessungsgrenzen ${eur0(RV27)} (RV/ALV), ${eur0(KV27)} (KV), JAEG ${eur0(JAEG27)} und ${eur0(JAEG_BES27)}`,
      url: 'https://dserver.bundestag.de/brd/2026/0576-26.pdf',
    },
    {
      title: '§ 6 SGB V',
      citation: 'Versicherungsfreiheit, Jahresarbeitsentgeltgrenze (Abs. 4, 6 und 7)',
      url: 'https://www.gesetze-im-internet.de/sgb_5/__6.html',
    },
    {
      title: '§ 223 SGB V',
      citation: 'Beitragspflicht, beitragspflichtige Einnahmen, Beitragsbemessungsgrenze der Krankenversicherung',
      url: 'https://www.gesetze-im-internet.de/sgb_5/__223.html',
    },
    {
      title: '§ 55 SGB XI',
      citation: 'Beitragssatz, Beitragsbemessungsgrenze und Kinderlosenzuschlag der Pflegeversicherung',
      url: 'https://www.gesetze-im-internet.de/sgb_11/__55.html',
    },
    {
      title: '§ 159 SGB VI',
      citation: 'Beitragsbemessungsgrenzen der Rentenversicherung',
      url: 'https://www.gesetze-im-internet.de/sgb_6/__159.html',
    },
    {
      title: '§ 8 SGB V',
      citation: 'Befreiung von der Versicherungspflicht',
      url: 'https://www.gesetze-im-internet.de/sgb_5/__8.html',
    },
    {
      title: 'Pflegeneuordnungsgesetz, Gesetzentwurf der Bundesregierung (BT-Drs. 21/8869)',
      citation: 'Art. 1 Nr. 48: § 55 SGB XI, Grenze nach § 223 Abs. 4 SGB V und Kinderlosenzuschlag 0,9',
      url: 'https://dserver.bundestag.de/btd/21/088/2108869.pdf',
    },
    {
      title: 'Deutscher Bundestag, Textarchiv 11.12.2026',
      citation: 'Pflegereform mit zahlreichen Änderungen beschlossen',
      url: 'https://www.bundestag.de/dokumente/textarchiv/2026/kw50-de-pflegeneuordnung-1243524',
    },
  ],
  relatedArticleSlugs: ['mindestlohn-2027-netto', 'weihnachtsgeld-netto-berechnen-2026'],
};
