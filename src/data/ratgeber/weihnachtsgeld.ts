import { AUTHOR_DISPLAY_NAME } from '@/config/site-owner';
import { RatgeberArticle } from '@/types/ratgeber';
import { calculateBonusNetto } from '@/lib/calculators/steuernGehalt';
import { LEGAL_VALUES_2026 } from '@/legal/de';
import { formatCurrency, formatNumber } from '@/lib/formatters';

// ---------------------------------------------------------------------------
// Alle Beträge in diesem Artikel kommen aus dem Bonus-Netto-Rechner der Website
// (Lohnsteuer nach PAP 2026, Sozialversicherung 2026) und werden beim Build berechnet.
// Annahmen, falls nicht anders angegeben: Steuerklasse I, keine Kinder, 30 Jahre,
// keine Kirchensteuer, gesetzlich versichert mit durchschnittlichem Zusatzbeitrag.
// ---------------------------------------------------------------------------
interface BonusResult {
  net: number;
  tax: number;
  sv: number;
  pct: number;
}

function bonus(regularGrossYear: number, bonusGross: number, taxClass = '1', churchTax = 'no'): BonusResult {
  const r = calculateBonusNetto({ regularGrossYear, bonus: bonusGross, taxClass, churchTax });
  const s = (id: string) => Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
  return { net: Number(r.primary.value), tax: s('taxOnBonus'), sv: s('svOnBonus'), pct: s('deductionPercentage') };
}

const eur = (n: number) => formatCurrency(n);
/** Whole-euro amounts (salaries, limits) without cents */
const eur0 = (n: number) => `${formatNumber(n, 0)} €`;
const pct = (n: number) => `${formatNumber(n, 1)} %`;

// Tabelle 1: Weihnachtsgeld in Höhe eines Monatsgehalts
const SALARIES = [30000, 40000, 50000, 60000, 80000, 100000];
const MONTHLY_TABLE = SALARIES.map((g) => {
  const b = Math.round(g / 12);
  const r = bonus(g, b);
  return [eur0(g), eur0(b), eur(r.tax), eur(r.sv), eur(r.net), pct(100 - r.pct)];
});

// Tabelle 2: gleicher Bonus, verschiedene Steuerklassen
const TC_GROSS = 45000;
const TC_BONUS = 2000;
const TAX_CLASS_TABLE = ['1', '3', '4', '5'].map((tc) => {
  const r = bonus(TC_GROSS, TC_BONUS, tc);
  return [`Steuerklasse ${tc === '1' ? 'I' : tc === '3' ? 'III' : tc === '4' ? 'IV' : 'V'}`, eur(r.tax), eur(r.sv), eur(r.net)];
});
const TC_I = bonus(TC_GROSS, TC_BONUS, '1');
const TC_III = bonus(TC_GROSS, TC_BONUS, '3');
const TC_V = bonus(TC_GROSS, TC_BONUS, '5');

// Rechenbeispiel (Standardwerte des Bonus-Netto-Rechners)
const EX_GROSS = 48000;
const EX_BONUS = 4000;
const EX = bonus(EX_GROSS, EX_BONUS);
const EX_CHURCH = bonus(EX_GROSS, EX_BONUS, '1', 'yes');

// Für den Text
const LOW = bonus(30000, 2500);
const HIGH = bonus(100000, Math.round(100000 / 12));
const MINIJOB_MONTH = LEGAL_VALUES_2026.minijobGrenze.value;
const MINIJOB_YEAR = MINIJOB_MONTH * 12;
const BBG_KV_YEAR = LEGAL_VALUES_2026.bbgKrankenversicherungJahr.value;
const BBG_RV_YEAR = LEGAL_VALUES_2026.bbgRentenversicherungJahr.value;

export const WEIHNACHTSGELD_ARTICLE: RatgeberArticle = {
  slug: 'weihnachtsgeld-netto-berechnen-2026',
  title: 'Weihnachtsgeld 2026: Wie viel bleibt netto? Tabellen und Rechenweg',
  metaTitle: 'Weihnachtsgeld 2026 netto berechnen: Tabellen & Rechenweg',
  metaDescription: `Wie viel vom Weihnachtsgeld 2026 netto bleibt: Tabellen für 30.000 bis 100.000 € Jahresgehalt, Steuerklassen im Vergleich und warum der Abzug höher ist als beim Gehalt.`,
  h1: 'Weihnachtsgeld 2026: Wie viel bleibt netto übrig?',
  category: 'steuern-gehalt',
  categoryName: 'Steuern & Gehalt',
  publishedAt: '2026-11-24',
  updatedAt: '2026-11-24',
  readingTimeMin: 6,
  coverIllustration: {
    src: '/images/ratgeber/weihnachtsgeld-netto-berechnen-2026-cover.webp',
    alt: 'Holztisch im warmen Abendlicht mit geöffnetem weißem Umschlag und leerem Blatt, grauem Taschenrechner ohne Anzeige, Tannenzweig und brennender Kerze',
    caption: 'Weihnachtsgeld wird als sonstiger Bezug abgerechnet, weshalb netto oft weniger ankommt als erwartet.',
    width: 1200,
    height: 675,
  },
  author: {
    name: AUTHOR_DISPLAY_NAME,
    role: 'RechenHafen',
  },
  summary: `Weihnachtsgeld ist für Lohnsteuer und Sozialversicherung ein „sonstiger Bezug“. Es wird nicht wie ein normales Monatsgehalt besteuert, sondern über die Jahreslohnsteuer: Der Arbeitgeber rechnet die Steuer auf das Jahresgehalt mit und ohne Weihnachtsgeld aus, die Differenz wird abgezogen. Weil das Weihnachtsgeld oben auf das Gehalt kommt, trifft es den höchsten Steuersatz, den Sie erreichen. Deshalb bleibt oft nur gut die Hälfte übrig: bei 30.000 € Jahresgehalt und einem Monatsgehalt Weihnachtsgeld rund ${pct(100 - LOW.pct)}, bei 100.000 € rund ${pct(100 - HIGH.pct)}.`,
  keyTakeaways: [
    `Weihnachtsgeld wird nach § 39b Abs. 3 EStG als sonstiger Bezug besteuert: Jahreslohnsteuer mit Weihnachtsgeld minus Jahreslohnsteuer ohne. Dadurch ist der Abzug prozentual höher als beim Monatsgehalt.`,
    `Bei ${eur0(EX_GROSS)} Jahresgehalt und ${eur0(EX_BONUS)} Weihnachtsgeld bleiben in Steuerklasse I ohne Kirchensteuer ${eur(EX.net)} netto (${pct(100 - EX.pct)}).`,
    `Die Steuerklasse macht viel aus: Von ${eur0(TC_BONUS)} Weihnachtsgeld bleiben bei ${eur0(TC_GROSS)} Jahresgehalt in Klasse III ${eur(TC_III.net)}, in Klasse V nur ${eur(TC_V.net)}.`,
    `Sozialabgaben fallen in voller Höhe an, bis die Beitragsbemessungsgrenzen erreicht sind (2026: ${eur0(BBG_KV_YEAR)} für Kranken- und Pflegeversicherung, ${eur0(BBG_RV_YEAR)} für Renten- und Arbeitslosenversicherung im Jahr).`,
    `Einen gesetzlichen Anspruch auf Weihnachtsgeld gibt es nicht. Er ergibt sich aus Arbeitsvertrag, Tarifvertrag, Betriebsvereinbarung oder betrieblicher Übung.`,
  ],
  primaryCalculator: {
    slug: 'bonus-netto-rechner',
    title: 'Weihnachtsgeld netto berechnen',
    ctaText: 'Netto vom Weihnachtsgeld berechnen',
    description: 'Jahresgehalt und Weihnachtsgeld eingeben: Der Rechner zeigt Lohnsteuer, Soli, Kirchensteuer und Sozialabgaben auf die Einmalzahlung und den Netto-Betrag.',
    badge: 'Lohnsteuer 2026',
  },
  secondaryCalculators: [
    {
      slug: 'brutto-netto-rechner',
      title: 'Brutto-Netto-Rechner',
      ctaText: 'Monatliches Netto berechnen',
      description: 'Ihr regulärer Netto-Monatslohn mit allen Abzügen, als Vergleich zum Weihnachtsgeld.',
    },
    {
      slug: 'minijob-rechner',
      title: 'Minijob-Rechner',
      ctaText: 'Minijob mit Weihnachtsgeld prüfen',
      description: `Prüft Verdienst und Rentenbeitrag im Minijob bis ${eur0(MINIJOB_MONTH)} im Monat.`,
    },
  ],
  sections: [
    {
      id: 'tabelle-monatsgehalt',
      title: 'Tabelle: Weihnachtsgeld in Höhe eines Monatsgehalts',
      paragraphs: [
        'Viele Tarifverträge und Arbeitsverträge sehen ein ganzes oder halbes Monatsgehalt als Weihnachtsgeld vor. Die Tabelle zeigt, was davon in Steuerklasse I ohne Kinder und ohne Kirchensteuer netto ankommt.',
      ],
      table: {
        headers: ['Jahresgehalt', 'Weihnachtsgeld (1/12)', 'Lohnsteuer + Soli', 'Sozialabgaben', 'Netto', 'Bleibt übrig'],
        rows: MONTHLY_TABLE,
      },
      callout: {
        type: 'info',
        title: 'Warum der Anteil oben wieder steigt',
        text: `Ab ${eur0(BBG_KV_YEAR)} Jahresgehalt fallen auf das Weihnachtsgeld keine Kranken- und Pflegeversicherungsbeiträge mehr an, ab ${eur0(BBG_RV_YEAR)} auch keine Renten- und Arbeitslosenbeiträge. Die höhere Lohnsteuer wird dadurch teilweise ausgeglichen.`,
      },
    },
    {
      id: 'warum-mehr-abzuege',
      title: 'Warum vom Weihnachtsgeld mehr abgezogen wird als vom Gehalt',
      paragraphs: [
        'Beim normalen Monatsgehalt rechnet die Lohnabrechnung so, als würden Sie zwölfmal das gleiche Gehalt bekommen. Das Weihnachtsgeld ist dagegen eine Einmalzahlung. Für sie schreibt § 39b Abs. 3 EStG ein eigenes Verfahren vor: Der Arbeitgeber ermittelt die Lohnsteuer für den voraussichtlichen Jahresarbeitslohn einmal ohne und einmal mit dem Weihnachtsgeld. Die Differenz ist die Lohnsteuer auf das Weihnachtsgeld.',
        'Weil das Weihnachtsgeld zusätzlich zum Gehalt kommt, wird es mit Ihrem Grenzsteuersatz besteuert, also mit dem höchsten Steuersatz, den Ihr Einkommen erreicht. Der ist immer höher als Ihr durchschnittlicher Steuersatz auf das Gehalt. Dazu kommen Solidaritätszuschlag (nur bei hohen Einkommen) und gegebenenfalls Kirchensteuer.',
        'Die Sozialversicherung behandelt das Weihnachtsgeld nach § 23a SGB IV als einmalig gezahltes Arbeitsentgelt: Es ist voll beitragspflichtig, solange die Beitragsbemessungsgrenzen des Jahres noch nicht ausgeschöpft sind.',
      ],
      callout: {
        type: 'tip',
        title: 'Zu viel Steuer gezahlt?',
        text: 'Die Lohnsteuer auf das Weihnachtsgeld ist nur eine Vorauszahlung. Abgerechnet wird mit der Einkommensteuer für das ganze Jahr. Wer zum Beispiel hohe Werbungskosten hat, bekommt mit der Steuererklärung einen Teil zurück.',
      },
    },
    {
      id: 'steuerklassen',
      title: 'Steuerklasse I, III, IV oder V: der Unterschied beim Weihnachtsgeld',
      paragraphs: [
        `Die Steuerklasse bestimmt, wie hoch die Lohnsteuer auf die Einmalzahlung ausfällt. Beispiel: ${eur0(TC_GROSS)} Jahresgehalt, ${eur0(TC_BONUS)} Weihnachtsgeld, keine Kinder, keine Kirchensteuer.`,
      ],
      table: {
        headers: ['Steuerklasse', 'Lohnsteuer + Soli', 'Sozialabgaben', 'Netto'],
        rows: TAX_CLASS_TABLE,
      },
      callout: {
        type: 'warning',
        title: 'Steuerklasse V ist kein Verlust für immer',
        text: `In Klasse V bleiben hier nur ${eur(TC_V.net)} statt ${eur(TC_I.net)} in Klasse I. Bei Ehepaaren wird das mit der gemeinsamen Steuererklärung ausgeglichen. Entscheidend ist die Jahressteuer des Paares, nicht der Abzug auf dem einzelnen Lohnzettel.`,
      },
    },
    {
      id: 'anspruch',
      title: 'Habe ich überhaupt Anspruch auf Weihnachtsgeld?',
      paragraphs: [
        'Ein gesetzlicher Anspruch auf Weihnachtsgeld besteht nicht. Er kann sich aus dem Arbeitsvertrag, einem Tarifvertrag oder einer Betriebsvereinbarung ergeben. Zahlt der Arbeitgeber mehrere Jahre hintereinander ohne Vorbehalt, kann nach der Rechtsprechung des Bundesarbeitsgerichts auch ein Anspruch aus betrieblicher Übung entstehen.',
        'Steht im Vertrag ein wirksamer Freiwilligkeitsvorbehalt, entsteht dieser Anspruch dagegen nicht. Ob eine Klausel wirksam ist, hängt vom Einzelfall ab. Bei Streit helfen Betriebsrat, Gewerkschaft oder eine Fachanwältin bzw. ein Fachanwalt für Arbeitsrecht weiter.',
      ],
    },
  ],
  workedExample: {
    title: `Rechenbeispiel: ${eur0(EX_BONUS)} Weihnachtsgeld bei ${eur0(EX_GROSS)} Jahresgehalt`,
    scenario: `Angestellte, Steuerklasse I, keine Kinder, 30 Jahre, gesetzlich krankenversichert, ${eur0(EX_GROSS)} Jahresgehalt, im Dezember ${eur0(EX_BONUS)} Weihnachtsgeld.`,
    formula: 'Lohnsteuer auf das Weihnachtsgeld = Jahreslohnsteuer (Gehalt + Weihnachtsgeld) − Jahreslohnsteuer (Gehalt)',
    steps: [
      {
        label: 'Schritt 1: Steuern auf die Einmalzahlung',
        calculation: `Lohnsteuer und Soli auf das Weihnachtsgeld: ${eur(EX.tax)}`,
        note: 'Differenz der Jahreslohnsteuer mit und ohne Weihnachtsgeld (§ 39b Abs. 3 EStG).',
      },
      {
        label: 'Schritt 2: Sozialabgaben',
        calculation: `Kranken-, Pflege-, Renten- und Arbeitslosenversicherung: ${eur(EX.sv)}`,
        note: 'Das Jahresgehalt liegt unter den Beitragsbemessungsgrenzen, daher ist das Weihnachtsgeld voll beitragspflichtig.',
      },
      {
        label: 'Schritt 3: Netto',
        calculation: `${eur0(EX_BONUS)} − ${eur(EX.tax)} − ${eur(EX.sv)} = ${eur(EX.net)}`,
      },
    ],
    resultSummary: `Von ${eur0(EX_BONUS)} Weihnachtsgeld bleiben ${eur(EX.net)} netto, also ${pct(100 - EX.pct)}. Mit Kirchensteuer (9 %) sind es ${eur(EX_CHURCH.net)}.`,
  },
  commonMistakes: [
    {
      mistake: 'Das Weihnachtsgeld mit dem eigenen Netto-Prozentsatz vom Gehalt hochrechnen.',
      correction: 'Das unterschätzt die Abzüge, weil das Weihnachtsgeld mit dem Grenzsteuersatz besteuert wird. Rechnen Sie die Einmalzahlung getrennt.',
    },
    {
      mistake: 'Glauben, Weihnachtsgeld sei steuerfrei oder wie eine Abfindung ermäßigt besteuert.',
      correction: 'Die Fünftelregelung nach § 34 EStG gilt nur für außerordentliche Einkünfte wie Abfindungen oder Vergütungen für mehrjährige Tätigkeit, nicht für das jährliche Weihnachtsgeld.',
    },
    {
      mistake: 'Im Minijob das Weihnachtsgeld vergessen.',
      correction: `Ein regelmäßig gezahltes Weihnachtsgeld zählt zum Verdienst. Zusammen mit dem Lohn darf es im Jahr ${eur0(MINIJOB_YEAR)} (12 × ${eur0(MINIJOB_MONTH)}) nicht übersteigen, sonst liegt kein Minijob mehr vor.`,
    },
  ],
  faqs: [
    {
      question: 'Zählt das Weihnachtsgeld beim Elterngeld?',
      answer: 'Nein. Nach § 2c Abs. 1 Satz 2 BEEG bleiben Einnahmen, die im Lohnsteuerabzug als sonstige Bezüge behandelt werden, bei der Berechnung des Elterngelds unberücksichtigt. Das betrifft auch Weihnachtsgeld und Urlaubsgeld.',
    },
    {
      question: 'Bekomme ich im Minijob Weihnachtsgeld?',
      answer: `Wenn es im Vertrag steht oder allen vergleichbaren Beschäftigten gezahlt wird, ja. Ein regelmäßig gezahltes Weihnachtsgeld wird bei der Verdienstgrenze mitgezählt: Lohn plus Weihnachtsgeld dürfen im Jahr höchstens ${eur0(MINIJOB_YEAR)} betragen.`,
    },
    {
      question: 'Ist Weihnachtsgeld im November anders besteuert als im Dezember?',
      answer: 'Bei der Lohnsteuer nicht: In beiden Monaten wird nach der Jahreslohnsteuer-Methode gerechnet. Bei den Sozialabgaben zählt die anteilige Beitragsbemessungsgrenze bis zum Auszahlungsmonat. Für Gehälter nahe der Grenze kann eine Zahlung im November deshalb etwas mehr Beiträge kosten als im Dezember. Der Rechner geht von der vollen Jahresgrenze aus.',
    },
    {
      question: 'Was ist der Unterschied zwischen Weihnachtsgeld und 13. Monatsgehalt?',
      answer: 'Steuerlich keiner, beides ist ein sonstiger Bezug. Arbeitsrechtlich kann es einen geben: Ein 13. Monatsgehalt ist oft Teil des vereinbarten Entgelts für die geleistete Arbeit, Weihnachtsgeld kann dagegen auch die Betriebstreue belohnen. Was gilt, steht im Vertrag oder Tarifvertrag.',
    },
  ],
  officialSources: [
    {
      title: '§ 39b Abs. 3 EStG',
      citation: 'Einbehaltung der Lohnsteuer bei sonstigen Bezügen',
      url: 'https://www.gesetze-im-internet.de/estg/__39b.html',
    },
    {
      title: '§ 23a SGB IV',
      citation: 'Einmalig gezahltes Arbeitsentgelt als beitragspflichtige Einnahmen',
      url: 'https://www.gesetze-im-internet.de/sgb_4/__23a.html',
    },
    {
      title: '§ 2c BEEG',
      citation: 'Einkommen aus nichtselbstständiger Erwerbstätigkeit (Elterngeld)',
      url: 'https://www.gesetze-im-internet.de/beeg/__2c.html',
    },
    {
      title: '§ 34 EStG',
      citation: 'Außerordentliche Einkünfte (Fünftelregelung)',
      url: 'https://www.gesetze-im-internet.de/estg/__34.html',
    },
  ],
  relatedArticleSlugs: ['grenzsteuersatz-durchschnittssteuersatz-unterschied', 'lohnsteuer-einkommensteuer-unterschied'],
};
