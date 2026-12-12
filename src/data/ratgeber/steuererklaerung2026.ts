import { AUTHOR_DISPLAY_NAME } from '@/config/site-owner';
import { RatgeberArticle } from '@/types/ratgeber';
import { calculateEinkommensteuer, calculateGrenzsteuersatz } from '@/lib/calculators/steuernGehalt';
import { LEGAL_VALUES_2025, LEGAL_VALUES_2026 } from '@/legal/de';
import { getTaxConfig } from '@/data/regulated/tax';
import { formatCurrency, formatNumber } from '@/lib/formatters';

// ---------------------------------------------------------------------------
// Alle Beträge in diesem Artikel werden beim Build berechnet: Einkommensteuer und Soli mit dem
// Einkommensteuerrechner der Website (Grundtarif 2026, § 32a EStG), Grenzsteuersatz mit dem
// Grenzsteuersatz-Rechner, Pauschalen aus LEGAL_VALUES_2026.
// Erstattung = (ESt + Soli bei zvE) − (ESt + Soli bei zvE − zusätzliche Werbungskosten).
// Annahmen, falls nicht anders angegeben: Steuerklasse I / Grundtabelle, keine Kirchensteuer,
// keine weiteren Einkünfte. Das zvE ist der Wert, den der Lohnsteuerabzug bereits mit dem
// Arbeitnehmer-Pauschbetrag unterstellt.
// ---------------------------------------------------------------------------

const TAX_YEAR = '2026';
const CONFIG = getTaxConfig(TAX_YEAR);
const YEAR = CONFIG.year;
if (YEAR !== 2026) throw new Error('Steuererklärung 2026: Steuerkonfiguration 2026 fehlt');

/** Arbeitnehmer-Pauschbetrag 2026 (§ 9a Satz 1 Nr. 1 Buchst. a EStG) */
const AN_PAUSCH = LEGAL_VALUES_2026.arbeitnehmerPauschbetrag.value;
/** Entfernungspauschale 2026 je Entfernungskilometer ab dem ersten km (§ 9 Abs. 1 Satz 3 Nr. 4 EStG i. d. F. StÄndG 2025) */
const KM_SATZ = LEGAL_VALUES_2026.pendlerpauschaleStandard.value;
if (LEGAL_VALUES_2026.pendlerpauschaleFernpendler.value !== KM_SATZ) {
  throw new Error('Entfernungspauschale 2026 ist nicht mehr einheitlich – Artikeltext prüfen');
}
/** Alte Staffelung bis 2025: 0,30 € für die ersten 20 km, 0,38 € ab dem 21. km */
const KM_SATZ_2025_NAH = LEGAL_VALUES_2025.pendlerpauschaleStandard.value;
const KM_SATZ_2025_FERN = LEGAL_VALUES_2025.pendlerpauschaleFernpendler.value;
const KM_GRENZE_2025 = 20;
/** Höchstbetrag ohne eigenes Auto (§ 9 Abs. 1 Satz 3 Nr. 4 Satz 2 EStG) */
const HOECHSTBETRAG_OHNE_AUTO = 4500;
const GRUNDFREIBETRAG = LEGAL_VALUES_2026.grundfreibetrag.value;

/**
 * Tagespauschale für die Arbeit in der häuslichen Wohnung (§ 4 Abs. 5 Satz 1 Nr. 6c EStG, für Arbeitnehmer
 * über § 9 Abs. 5 EStG): 6 € je Tag, höchstens 1.260 € im Jahr. Nicht in LEGAL_VALUES hinterlegt, daher hier
 * mit Quelle gepflegt (geprüft am 11.12.2026 auf gesetze-im-internet.de/estg/__4.html).
 */
const HO_TAG = 6;
const HO_MAX = 1260;
const HO_MAX_TAGE = HO_MAX / HO_TAG;

/** Grenze für Nebeneinkünfte und Lohnersatzleistungen in § 46 Abs. 2 Nr. 1 EStG */
const GRENZE_46 = 410;

/** Arbeitstage im Jahr wie im Pendlerpauschale-Rechner (Standardwert) */
const ARBEITSTAGE = 220;

const eur = (n: number) => formatCurrency(n);
const eur0 = (n: number) => `${formatNumber(n, 0)} €`;
const num = (n: number, d = 2) => formatNumber(n, d);
const pct = (n: number) => `${formatNumber(n, 1)} %`;
const cents = (n: number) => Math.round(n * 100) / 100;

interface TaxResult {
  est: number;
  solz: number;
  total: number;
}

function tax(zvE: number, churchTaxRate = '0'): TaxResult {
  const r = calculateEinkommensteuer({ taxYear: TAX_YEAR, taxableIncome: zvE, tariffType: 'grund', churchTaxRate });
  const s = (id: string) => Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
  return { est: Number(r.primary.value), solz: s('solz'), total: s('totalTax') };
}

/** Erstattung (ESt + Soli), wenn zusätzlich `extra` Euro Werbungskosten das zvE mindern */
function refund(zvE: number, extra: number, churchTaxRate = '0'): number {
  return cents(tax(zvE, churchTaxRate).total - tax(zvE - extra, churchTaxRate).total);
}

function grenz(zvE: number): number {
  return Number(calculateGrenzsteuersatz({ taxYear: TAX_YEAR, taxableIncome: zvE }).primary.value);
}

const fahrt2026 = (km: number, tage = ARBEITSTAGE) => cents(km * KM_SATZ * tage);
const fahrt2025 = (km: number, tage = ARBEITSTAGE) =>
  cents((Math.min(km, KM_GRENZE_2025) * KM_SATZ_2025_NAH + Math.max(0, km - KM_GRENZE_2025) * KM_SATZ_2025_FERN) * tage);

// Tabelle 1: Erstattung für zusätzliche Werbungskosten
const ZVES = [30000, 45000, 60000, 80000];
const EXTRAS = [500, 1000, 2000];
const WK_TABLE = ZVES.map((z) => [eur0(z), pct(grenz(z)), ...EXTRAS.map((x) => eur0(refund(z, x)))]);
const R30_1000 = refund(30000, 1000);
const R80_1000 = refund(80000, 1000);
const SOLI_80 = tax(80000);
const SOLI_FREIGRENZE = CONFIG.solzFreigrenzeSingle;
const SOLI_80_DIFF = cents(SOLI_80.solz - tax(80000 - 1000).solz);

// Tabelle 2: Pendlerpauschale 2026
const PENDLER_ZVE = 45000;
const KMS = [10, 20, 30, 50];
const PENDLER_ROWS = KMS.map((km) => {
  const p = fahrt2026(km);
  const over = Math.max(0, p - AN_PAUSCH);
  return { km, p, old: fahrt2025(km), over, r: refund(PENDLER_ZVE, over) };
});
const PENDLER_TABLE = PENDLER_ROWS.map(({ km, p, old, over, r }) => [
  `${km} km`,
  eur(p),
  eur(old),
  over > 0 ? eur(over) : '0 € (unter Pauschbetrag)',
  eur0(r),
]);
const P10 = PENDLER_ROWS[0];
const P30 = PENDLER_ROWS[2];
/** Ab dieser Entfernung übersteigt die Pendlerpauschale allein den Arbeitnehmer-Pauschbetrag */
const BREAKEVEN_KM = Math.floor(AN_PAUSCH / (KM_SATZ * ARBEITSTAGE)) + 1;
const PER_KM_YEAR = cents(KM_SATZ * ARBEITSTAGE);
const GRENZ_45 = grenz(PENDLER_ZVE);

// Homeoffice
const HO_BEISPIEL_TAGE = 100;
const HO_BEISPIEL = HO_BEISPIEL_TAGE * HO_TAG;

// Rechenbeispiel
const EX_ZVE = 45000;
const EX_KM = 25;
const EX_HO_TAGE = 40;
const EX_BUERO_TAGE = ARBEITSTAGE - EX_HO_TAGE;
const EX_ARBEITSMITTEL = 300;
const EX_FAHRT = fahrt2026(EX_KM, EX_BUERO_TAGE);
const EX_HO = EX_HO_TAGE * HO_TAG;
const EX_WK = cents(EX_FAHRT + EX_HO + EX_ARBEITSMITTEL);
const EX_OVER = cents(EX_WK - AN_PAUSCH);
const EX_NEW_ZVE = Math.floor(EX_ZVE - EX_OVER);
const EX_BEFORE = tax(EX_ZVE);
const EX_AFTER = tax(EX_NEW_ZVE);
const EX_REFUND = cents(EX_BEFORE.total - EX_AFTER.total);
const EX_REFUND_KIST = refund(EX_ZVE, EX_OVER, '9');
const EX_GRENZ = grenz(EX_ZVE);
if (EX_BEFORE.solz > 0) throw new Error('Rechenbeispiel: Text sagt "kein Soli", Engine liefert Soli');

// Fristen für die Erklärung 2026
const DE_DATE = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const DE_WEEKDAY = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'UTC' });
const fmtDate = (d: Date) => DE_DATE.format(d);
/** § 108 Abs. 3 AO: Fällt das Fristende auf Samstag oder Sonntag, endet die Frist am nächsten Werktag. */
function nextWorkday(d: Date): Date {
  const r = new Date(d);
  while (r.getUTCDay() === 0 || r.getUTCDay() === 6) r.setUTCDate(r.getUTCDate() + 1);
  return r;
}
/** § 149 Abs. 2 AO: sieben Monate nach Ablauf des Kalenderjahres = 31. Juli des Folgejahres */
const FRIST_OHNE_NOMINAL = new Date(Date.UTC(YEAR + 1, 6, 31));
const FRIST_OHNE = nextWorkday(FRIST_OHNE_NOMINAL);
/** § 149 Abs. 3 AO: letzter Tag des Februars des zweiten Folgejahres */
const FRIST_MIT_NOMINAL = new Date(Date.UTC(YEAR + 2, 2, 0));
const FRIST_MIT = nextWorkday(FRIST_MIT_NOMINAL);
const FRIST_OHNE_SHIFTED = FRIST_OHNE.getTime() !== FRIST_OHNE_NOMINAL.getTime();
/** Festsetzungsfrist vier Jahre ab Ende des Steuerjahres (§ 169 Abs. 2 Nr. 2, § 170 Abs. 1 AO) */
const ANTRAG_BIS = `31. Dezember ${YEAR + 4}`;

const FRIST_OHNE_TEXT = FRIST_OHNE_SHIFTED
  ? `${fmtDate(FRIST_OHNE)} (der ${fmtDate(FRIST_OHNE_NOMINAL)} ist ein ${DE_WEEKDAY.format(FRIST_OHNE_NOMINAL)}, die Frist verschiebt sich nach § 108 Abs. 3 AO auf den nächsten Werktag)`
  : fmtDate(FRIST_OHNE);

export const STEUERERKLAERUNG_2026_ARTICLE: RatgeberArticle = {
  slug: 'steuererklaerung-2026-erstattung',
  title: 'Steuererklärung 2026: Lohnt sie sich, und wie viel Erstattung ist drin?',
  metaTitle: 'Steuererklärung 2026: Lohnt sie sich? Erstattung & Fristen',
  metaDescription: `Steuererklärung 2026: Erstattung für 500 bis 2.000 € Werbungskosten, Pendlerpauschale ${eur(KM_SATZ)} ab km 1, Homeoffice, Abgabepflicht und Fristen 2027.`,
  h1: 'Steuererklärung 2026: Lohnt sie sich, und wie viel bekommen Sie zurück?',
  category: 'steuern-gehalt',
  categoryName: 'Steuern & Gehalt',
  publishedAt: '2026-12-11',
  updatedAt: '2026-12-11',
  readingTimeMin: 9,
  coverIllustration: {
    src: '/images/ratgeber/steuererklaerung-2026-erstattung-cover.webp',
    alt: 'Aufgeräumter Holzschreibtisch am Fenster mit geschlossenem Laptop, Ordner voller weißer Blätter, Stift, Lesebrille und einer Tasse Kaffee',
    caption: 'Gesammelte Belege und Unterlagen bilden die Grundlage für die Einkommensteuererklärung.',
    width: 1200,
    height: 675,
  },
  author: {
    name: AUTHOR_DISPLAY_NAME,
    role: 'RechenHafen',
  },
  summary: `Ab Januar ${YEAR + 1} können Sie die Steuererklärung für ${YEAR} abgeben. Ob sich das lohnt, hängt vor allem davon ab, ob Ihre Werbungskosten über dem Arbeitnehmer-Pauschbetrag von ${eur0(AN_PAUSCH)} liegen. Nur diesen Betrag berücksichtigt der Arbeitgeber beim Lohnsteuerabzug. Jeder Euro darüber senkt Ihr zu versteuerndes Einkommen und bringt Steuer in Höhe Ihres Grenzsteuersatzes zurück: bei ${eur0(30000)} zu versteuerndem Einkommen sind das für ${eur0(1000)} zusätzliche Werbungskosten rund ${eur0(R30_1000)}, bei ${eur0(80000)} rund ${eur0(R80_1000)}. Seit ${YEAR} gilt die Pendlerpauschale von ${eur(KM_SATZ)} schon ab dem ersten Kilometer. Ab ${BREAKEVEN_KM} km Arbeitsweg reicht sie allein, um über den Pauschbetrag zu kommen.`,
  keyTakeaways: [
    `Der Lohnsteuerabzug ${YEAR} unterstellt nur den Arbeitnehmer-Pauschbetrag von ${eur0(AN_PAUSCH)}. Was Sie an Werbungskosten darüber hinaus haben, bekommen Sie nur mit der Steuererklärung zurück.`,
    `Die Erstattung entspricht ungefähr den zusätzlichen Werbungskosten mal Grenzsteuersatz: ${eur0(1000)} mehr bringen in Steuerklasse I zwischen rund ${eur0(R30_1000)} (${eur0(30000)} zvE) und ${eur0(R80_1000)} (${eur0(80000)} zvE).`,
    `Pendlerpauschale ${YEAR}: ${eur(KM_SATZ)} je Entfernungskilometer ab dem ersten Kilometer. Bei ${ARBEITSTAGE} Arbeitstagen liegen Sie ab ${BREAKEVEN_KM} km einfacher Strecke über dem Pauschbetrag.`,
    `Homeoffice-Pauschale: ${eur0(HO_TAG)} pro Tag, höchstens ${eur0(HO_MAX)} (${num(HO_MAX_TAGE, 0)} Tage). Sie zählt zu den Werbungskosten und kommt nicht zusätzlich zum Pauschbetrag.`,
    `Pflicht zur Abgabe besteht unter anderem bei Steuerklasse III/V oder IV mit Faktor, mehreren Arbeitgebern (Klasse VI) und mehr als ${eur0(GRENZE_46)} Lohnersatzleistungen wie Elterngeld oder Krankengeld.`,
    `Frist ohne Steuerberater: ${fmtDate(FRIST_OHNE)}. Freiwillig können Sie die Erklärung ${YEAR} bis zum ${ANTRAG_BIS} abgeben.`,
  ],
  primaryCalculator: {
    slug: 'einkommensteuerrechner',
    title: 'Einkommensteuer 2026 berechnen',
    ctaText: 'Einkommensteuer 2026 berechnen',
    description: 'Zu versteuerndes Einkommen mit und ohne Ihre zusätzlichen Werbungskosten eingeben: Die Differenz von Einkommensteuer und Soli ist Ihre ungefähre Erstattung.',
    badge: 'Tarif 2026',
  },
  secondaryCalculators: [
    {
      slug: 'pendlerpauschale-rechner',
      title: 'Pendlerpauschale-Rechner',
      ctaText: 'Pendlerpauschale 2026 berechnen',
      description: `Entfernung, Arbeitstage und Homeoffice-Tage eingeben: Der Rechner zeigt Ihre Entfernungspauschale ${YEAR} mit ${eur(KM_SATZ)} je Kilometer.`,
    },
    {
      slug: 'grenzsteuersatz-rechner',
      title: 'Grenzsteuersatz-Rechner',
      ctaText: 'Grenzsteuersatz ermitteln',
      description: 'Zeigt, mit welchem Satz jeder zusätzlich abgesetzte Euro Ihre Steuer senkt.',
    },
  ],
  sections: [
    {
      id: 'warum-erstattung',
      title: 'Warum es oft Geld zurück gibt',
      paragraphs: [
        `Die Lohnsteuer, die Ihr Arbeitgeber jeden Monat einbehält, ist eine Vorauszahlung auf die Einkommensteuer. Dabei rechnet der Arbeitgeber nur mit festen Pauschalen, vor allem mit dem Arbeitnehmer-Pauschbetrag von ${eur0(AN_PAUSCH)} für Werbungskosten. Ihre tatsächlichen Kosten für Arbeitsweg, Homeoffice oder Fortbildung kennt er nicht.`,
        `Erst in der Steuererklärung setzt das Finanzamt Ihre echten Werbungskosten an. Liegen sie über ${eur0(AN_PAUSCH)}, sinkt Ihr zu versteuerndes Einkommen (zvE) um die Differenz. Ein Euro weniger zvE spart Steuer in Höhe Ihres Grenzsteuersatzes, also des Satzes, mit dem Ihr letzter verdienter Euro besteuert wird. Deshalb bringen die gleichen Kosten bei höherem Einkommen mehr zurück.`,
        'Liegen Ihre Werbungskosten unter dem Pauschbetrag, ändert die Erklärung daran nichts: Das Finanzamt setzt dann automatisch den Pauschbetrag an. Geld zurück gibt es dann nur aus anderen Gründen, etwa wegen Sonderausgaben, Handwerkerrechnungen oder weil Sie nicht das ganze Jahr gearbeitet haben.',
      ],
      callout: {
        type: 'info',
        title: 'Unterjähriger Jobstart oder Arbeitslosigkeit',
        text: `Die Lohnsteuer wird im Monat so berechnet, als würden Sie das ganze Jahr verdienen. Haben Sie ${YEAR} nur einige Monate gearbeitet, war der Abzug zu hoch. Bis zum Grundfreibetrag von ${eur0(GRUNDFREIBETRAG)} zvE fällt überhaupt keine Einkommensteuer an.`,
      },
    },
    {
      id: 'tabelle-erstattung',
      title: 'Tabelle: Erstattung für zusätzliche Werbungskosten',
      paragraphs: [
        `Die Tabelle zeigt, wie viel Einkommensteuer und Solidaritätszuschlag sinken, wenn Ihre Werbungskosten den Pauschbetrag um 500, 1.000 oder 2.000 € übersteigen. Gerechnet ist mit dem Grundtarif ${YEAR} (Steuerklasse I), ohne Kirchensteuer. Das zvE in der ersten Spalte ist der Wert vor den zusätzlichen Kosten. Beträge auf volle Euro gerundet.`,
      ],
      table: {
        headers: ['zvE', 'Grenzsteuersatz', '+ 500 € Werbungskosten', '+ 1.000 €', '+ 2.000 €'],
        rows: WK_TABLE,
      },
      callout: {
        type: 'tip',
        title: 'Soli nur bei hohen Einkommen',
        text: `Bis ${eur0(SOLI_FREIGRENZE)} Einkommensteuer fällt ${YEAR} kein Soli an. Bei ${eur0(80000)} zvE liegt die Steuer mit ${eur0(SOLI_80.est)} darüber, in der sogenannten Milderungszone. Dort steigt der Soli besonders steil, deshalb sind von der Erstattung für ${eur0(1000)} hier allein ${eur(SOLI_80_DIFF)} Soli.`,
      },
    },
    {
      id: 'pendlerpauschale-2026',
      title: `Pendlerpauschale ${YEAR}: ${eur(KM_SATZ)} ab dem ersten Kilometer`,
      paragraphs: [
        `Mit dem Steueränderungsgesetz 2025 gilt ab ${YEAR} ein einheitlicher Satz von ${eur(KM_SATZ)} je vollem Entfernungskilometer (§ 9 Abs. 1 Satz 3 Nr. 4 EStG). Bis 2025 gab es für die ersten ${KM_GRENZE_2025} km nur ${eur(KM_SATZ_2025_NAH)}. Gezählt wird die einfache Strecke zwischen Wohnung und erster Tätigkeitsstätte, und zwar für jeden Tag, an dem Sie tatsächlich hingefahren sind. Das Verkehrsmittel spielt keine Rolle. Ohne eigenes oder überlassenes Auto ist die Pauschale auf ${eur0(HOECHSTBETRAG_OHNE_AUTO)} im Jahr begrenzt.`,
        `Jeder Kilometer bringt bei ${ARBEITSTAGE} Arbeitstagen ${eur(PER_KM_YEAR)} Werbungskosten im Jahr. Die Tabelle zeigt, wie viel davon über dem Pauschbetrag von ${eur0(AN_PAUSCH)} liegt und was das bei ${eur0(PENDLER_ZVE)} zvE (Grenzsteuersatz ${pct(GRENZ_45)}) bringt, wenn Sie sonst keine Werbungskosten haben.`,
      ],
      table: {
        headers: ['Einfache Strecke', `Pauschale ${YEAR}`, 'Nach alter Regel (bis 2025)', 'Über dem Pauschbetrag', `Erstattung bei ${eur0(PENDLER_ZVE)} zvE`],
        rows: PENDLER_TABLE,
      },
      callout: {
        type: 'info',
        title: 'Kurze Wege zählen trotzdem',
        text: `${P10.km} km allein reichen nicht, zusammen mit Homeoffice-Tagen oder Arbeitsmitteln aber oft. Bei ${P30.km} km bringt die Pauschale allein schon rund ${eur0(P30.r)}.`,
      },
    },
    {
      id: 'homeoffice-weitere-kosten',
      title: 'Homeoffice-Pauschale und weitere Kosten',
      paragraphs: [
        `Für jeden Tag, an dem Sie überwiegend zu Hause arbeiten, können Sie ${eur0(HO_TAG)} ansetzen, höchstens ${eur0(HO_MAX)} im Jahr, also für ${num(HO_MAX_TAGE, 0)} Tage (§ 4 Abs. 5 Satz 1 Nr. 6c EStG, für Arbeitnehmer über § 9 Abs. 5 EStG). Ein eigenes Arbeitszimmer brauchen Sie dafür nicht. Für denselben Tag gibt es in der Regel nicht zusätzlich die Pendlerpauschale. Wichtig: Die Homeoffice-Pauschale ist Teil der Werbungskosten. Wer nur ${HO_BEISPIEL_TAGE} Homeoffice-Tage hat, kommt damit auf ${eur0(HO_BEISPIEL)} und bleibt allein noch unter dem Pauschbetrag.`,
        '**Arbeitsmittel und Fortbildung:** Fachliteratur, typische Berufskleidung, beruflich genutzte Computer, Kurse und Bewerbungskosten zählen ebenfalls zu den Werbungskosten.',
        `**Gewerkschaftsbeiträge:** Neu ab ${YEAR}: Sie werden nach § 9a Satz 3 EStG neben dem Arbeitnehmer-Pauschbetrag berücksichtigt. Sie lohnen sich also auch dann, wenn Sie sonst unter ${eur0(AN_PAUSCH)} Werbungskosten bleiben.`,
        '**Außerhalb der Werbungskosten:** Für Handwerker und haushaltsnahe Dienstleistungen gibt es eine Ermäßigung, die direkt von der Steuer abgezogen wird (§ 35a EStG). Spenden, Kirchensteuer und Vorsorgebeiträge sind Sonderausgaben. Wer eine Abfindung bekommen hat, erhält die günstigere Fünftelregelung (§ 34 EStG) nur über die Steuererklärung, weil der Arbeitgeber sie im Lohnsteuerabzug nicht mehr anwendet.',
      ],
    },
    {
      id: 'pflichtveranlagung',
      title: 'Wer die Steuererklärung 2026 abgeben muss',
      paragraphs: [
        'Als Arbeitnehmer sind Sie nur in den Fällen von § 46 Abs. 2 EStG zur Abgabe verpflichtet. Die wichtigsten:',
        `**Nebeneinkünfte über ${eur0(GRENZE_46)}:** Einkünfte, von denen keine Lohnsteuer einbehalten wurde, etwa aus Vermietung oder selbstständiger Nebentätigkeit, betragen zusammen mehr als ${eur0(GRENZE_46)} (Nr. 1).`,
        `**Lohnersatzleistungen über ${eur0(GRENZE_46)}:** Sie haben zum Beispiel Elterngeld, Kurzarbeitergeld, Krankengeld oder Arbeitslosengeld I von mehr als ${eur0(GRENZE_46)} bezogen (Nr. 1). Diese Leistungen sind steuerfrei, erhöhen aber den Steuersatz auf Ihr übriges Einkommen (Progressionsvorbehalt). Hier kommt es oft zu einer Nachzahlung.`,
        '**Mehrere Arbeitgeber gleichzeitig:** Sie hatten nebeneinander zwei oder mehr Arbeitsverhältnisse, eines davon in Steuerklasse VI (Nr. 2).',
        '**Ehepaare mit Steuerklasse III/V oder IV mit Faktor:** Beide haben Arbeitslohn bezogen und einer war in Klasse V oder VI, oder bei Klasse IV war ein Faktor eingetragen (Nr. 3a).',
        '**Freibetrag in den Lohnsteuerabzugsmerkmalen:** Sie haben sich für 2026 einen Freibetrag eintragen lassen, zum Beispiel für hohe Fahrtkosten, und Ihr Arbeitslohn liegt über der gesetzlichen Grenze (Nr. 4).',
        'Außerdem müssen Sie abgeben, wenn das Finanzamt Sie dazu auffordert. Wer zu keiner dieser Gruppen gehört, gibt freiwillig ab (Antragsveranlagung nach § 46 Abs. 2 Nr. 8 EStG).',
      ],
    },
    {
      id: 'fristen',
      title: 'Fristen für die Steuererklärung 2026',
      paragraphs: [
        `**Ohne Steuerberater:** Nach § 149 Abs. 2 AO endet die Frist sieben Monate nach Ablauf des Jahres. Für ${YEAR} ist das der ${FRIST_OHNE_TEXT}.`,
        `**Mit Steuerberater oder Lohnsteuerhilfeverein:** Nach § 149 Abs. 3 AO bis zum letzten Februartag des übernächsten Jahres, also bis zum ${fmtDate(FRIST_MIT)}. Das Finanzamt kann die Erklärung im Einzelfall früher anfordern.`,
        `**Freiwillige Abgabe:** Für die Antragsveranlagung gilt keine Abgabefrist, sondern die vierjährige Festsetzungsfrist (§ 169 Abs. 2 Nr. 2 AO). Die Erklärung ${YEAR} muss spätestens am ${ANTRAG_BIS} beim Finanzamt sein. Bis Ende ${YEAR} können Sie entsprechend noch die Erklärung ${YEAR - 4} nachholen.`,
      ],
      callout: {
        type: 'warning',
        title: 'Verspätet bei Abgabepflicht',
        text: 'Wer abgeben muss und die Frist verpasst, riskiert einen Verspätungszuschlag (§ 152 AO). Wenn es knapp wird, beantragen Sie vor Fristende eine Verlängerung beim Finanzamt.',
      },
    },
  ],
  workedExample: {
    title: `Rechenbeispiel: Pendeln, Homeoffice und Arbeitsmittel bei ${eur0(EX_ZVE)} zvE`,
    scenario: `Angestellte, Steuerklasse I, ${eur0(EX_ZVE)} zu versteuerndes Einkommen laut Lohnsteuerabzug (mit Arbeitnehmer-Pauschbetrag). ${EX_KM} km einfacher Arbeitsweg an ${EX_BUERO_TAGE} Tagen, ${EX_HO_TAGE} Homeoffice-Tage, ${eur0(EX_ARBEITSMITTEL)} für Fachliteratur und Arbeitsmittel. Keine Kirchensteuer.`,
    formula: 'Erstattung = Steuer (zvE) − Steuer (zvE − Werbungskosten über dem Pauschbetrag)',
    steps: [
      {
        label: 'Schritt 1: Pendlerpauschale',
        calculation: `${EX_KM} km × ${eur(KM_SATZ)} × ${EX_BUERO_TAGE} Tage = ${eur(EX_FAHRT)}`,
        note: 'Nur die einfache Strecke, nur Tage im Büro.',
      },
      {
        label: 'Schritt 2: Homeoffice-Pauschale',
        calculation: `${EX_HO_TAGE} Tage × ${eur0(HO_TAG)} = ${eur(EX_HO)}`,
      },
      {
        label: 'Schritt 3: Werbungskosten gesamt',
        calculation: `${eur(EX_FAHRT)} + ${eur(EX_HO)} + ${eur(EX_ARBEITSMITTEL)} = ${eur(EX_WK)}`,
      },
      {
        label: 'Schritt 4: Betrag über dem Pauschbetrag',
        calculation: `${eur(EX_WK)} − ${eur(AN_PAUSCH)} = ${eur(EX_OVER)}`,
        note: 'Der Pauschbetrag steckt schon im Lohnsteuerabzug, nur der Rest wirkt zusätzlich.',
      },
      {
        label: 'Schritt 5: Steuer vorher und nachher',
        calculation: `zvE ${eur0(EX_ZVE)}: ${eur(EX_BEFORE.total)} Einkommensteuer · zvE ${eur0(EX_NEW_ZVE)}: ${eur(EX_AFTER.total)}`,
        note: `Grundtarif ${YEAR}, Soli fällt bei diesem Einkommen nicht an.`,
      },
      {
        label: 'Schritt 6: Erstattung',
        calculation: `${eur(EX_BEFORE.total)} − ${eur(EX_AFTER.total)} = ${eur(EX_REFUND)}`,
        note: `Gegenprobe: ${eur(EX_OVER)} × Grenzsteuersatz ${pct(EX_GRENZ)} ≈ ${eur0((EX_OVER * EX_GRENZ) / 100)}.`,
      },
    ],
    resultSummary: `Die Steuererklärung bringt in diesem Fall rund ${eur0(EX_REFUND)} zurück, mit 9 % Kirchensteuer rund ${eur0(EX_REFUND_KIST)}. Weicht Ihre einbehaltene Lohnsteuer aus anderen Gründen ab, etwa wegen Lohnersatzleistungen oder Vorsorgeaufwendungen, ändert sich das Ergebnis entsprechend.`,
  },
  commonMistakes: [
    {
      mistake: 'Alle Werbungskosten als Erstattung erwarten.',
      correction: `Zurück kommt nur die Steuer auf die Kosten, nicht die Kosten selbst. Bei ${eur0(PENDLER_ZVE)} zvE sind das rund ${pct(GRENZ_45)} des Betrags über dem Pauschbetrag.`,
    },
    {
      mistake: 'Die Werbungskosten zusätzlich zum Pauschbetrag abziehen.',
      correction: `Sie bekommen entweder den Pauschbetrag von ${eur0(AN_PAUSCH)} oder Ihre tatsächlichen Kosten, nicht beides. Ausnahme ab ${YEAR}: Gewerkschaftsbeiträge zählen zusätzlich.`,
    },
    {
      mistake: 'Bei der Pendlerpauschale Hin- und Rückweg zählen.',
      correction: `Angesetzt wird nur die einfache Entfernung. ${P30.km} km Arbeitsweg sind ${P30.km} Entfernungskilometer, nicht ${P30.km * 2}.`,
    },
  ],
  faqs: [
    {
      question: 'Bis wann muss ich die Steuererklärung 2026 abgeben?',
      answer: `Wenn Sie zur Abgabe verpflichtet sind, bis zum ${fmtDate(FRIST_OHNE)}, mit Steuerberater oder Lohnsteuerhilfeverein bis zum ${fmtDate(FRIST_MIT)}. Geben Sie freiwillig ab, haben Sie bis zum ${ANTRAG_BIS} Zeit.`,
    },
    {
      question: 'Ab wann kann ich die Steuererklärung 2026 einreichen?',
      answer: `Über ELSTER ab Anfang Januar ${YEAR + 1}. Arbeitgeber müssen die Lohnsteuerbescheinigung bis Ende Februar ${YEAR + 1} an das Finanzamt übermitteln. Viele Finanzämter bearbeiten Erklärungen deshalb erst ab März.`,
    },
    {
      question: 'Lohnt sich die Steuererklärung bei nur 10 km Arbeitsweg?',
      answer: `Allein durch das Pendeln nicht: ${P10.km} km bringen bei ${ARBEITSTAGE} Tagen ${eur(P10.p)}, weniger als der Pauschbetrag von ${eur0(AN_PAUSCH)}. Mit Homeoffice-Tagen, Arbeitsmitteln, Handwerkerrechnungen oder einer Fortbildung kann es sich trotzdem lohnen.`,
    },
    {
      question: 'Kann ich Homeoffice- und Pendlerpauschale für denselben Tag ansetzen?',
      answer: `In der Regel nicht. Für einen Tag im Homeoffice gibt es ${eur0(HO_TAG)}, für einen Tag im Büro die Pendlerpauschale. Ziehen Sie Homeoffice-Tage von den Fahrtagen ab, wie es auch der Pendlerpauschale-Rechner tut.`,
    },
    {
      question: 'Muss ich nach Elterngeld oder Krankengeld eine Steuererklärung abgeben?',
      answer: `Ja, wenn die Lohnersatzleistungen ${YEAR} zusammen mehr als ${eur0(GRENZE_46)} betragen (§ 46 Abs. 2 Nr. 1 EStG). Sie bleiben steuerfrei, erhöhen aber den Steuersatz auf Ihr Gehalt. Planen Sie deshalb eine mögliche Nachzahlung ein.`,
    },
    {
      question: 'Wie berechne ich meine eigene Erstattung?',
      answer: 'Geben Sie im Einkommensteuerrechner Ihr zu versteuerndes Einkommen einmal mit und einmal ohne die Werbungskosten über dem Pauschbetrag ein. Die Differenz der Gesamtsteuer ist Ihre ungefähre Erstattung. Für eine schnelle Schätzung genügt: Betrag über dem Pauschbetrag × Grenzsteuersatz.',
    },
  ],
  officialSources: [
    {
      title: '§ 9 EStG',
      citation: `Werbungskosten, Entfernungspauschale ${eur(KM_SATZ)} je Kilometer (Abs. 1 Satz 3 Nr. 4)`,
      url: 'https://www.gesetze-im-internet.de/estg/__9.html',
    },
    {
      title: '§ 9a EStG',
      citation: `Arbeitnehmer-Pauschbetrag ${eur0(AN_PAUSCH)}, Gewerkschaftsbeiträge daneben (Satz 3)`,
      url: 'https://www.gesetze-im-internet.de/estg/__9a.html',
    },
    {
      title: '§ 4 Abs. 5 Satz 1 Nr. 6c EStG',
      citation: `Tagespauschale ${eur0(HO_TAG)}, höchstens ${eur0(HO_MAX)} im Jahr`,
      url: 'https://www.gesetze-im-internet.de/estg/__4.html',
    },
    {
      title: '§ 46 EStG',
      citation: 'Veranlagung bei Einkünften aus nichtselbstständiger Arbeit (Pflicht- und Antragsveranlagung)',
      url: 'https://www.gesetze-im-internet.de/estg/__46.html',
    },
    {
      title: '§ 32a EStG',
      citation: `Einkommensteuertarif ${YEAR}`,
      url: 'https://www.gesetze-im-internet.de/estg/__32a.html',
    },
    {
      title: '§ 149 AO',
      citation: 'Abgabefristen für Steuererklärungen',
      url: 'https://www.gesetze-im-internet.de/ao_1977/__149.html',
    },
    {
      title: '§ 108 AO',
      citation: 'Fristende an Samstagen, Sonntagen und Feiertagen',
      url: 'https://www.gesetze-im-internet.de/ao_1977/__108.html',
    },
    {
      title: '§ 169 AO',
      citation: 'Festsetzungsfrist von vier Jahren',
      url: 'https://www.gesetze-im-internet.de/ao_1977/__169.html',
    },
    {
      title: 'Bundesministerium der Finanzen',
      citation: 'Die wichtigsten steuerlichen Änderungen 2026 (Pendlerpauschale ab dem ersten Kilometer)',
      url: 'https://www.bundesfinanzministerium.de/Content/DE/Standardartikel/Themen/Steuern/das-aendert-sich-2026.html',
    },
  ],
  relatedArticleSlugs: ['lohnsteuer-einkommensteuer-unterschied', 'grenzsteuersatz-durchschnittssteuersatz-unterschied'],
};
