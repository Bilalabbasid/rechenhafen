import { AUTHOR_DISPLAY_NAME } from '@/config/site-owner';
import { RatgeberArticle } from '@/types/ratgeber';
import { CalculationResult, CalculatorDefinition } from '@/types/calculator';
import { EXTRA_AUTO_ARBEIT } from '@/data/calculators/extra/autoArbeit';
import { EXTRA_GESUNDHEIT_FAMILIE } from '@/data/calculators/extra/gesundheitFamilie';
import { formatNumber } from '@/lib/formatters';

// ---------------------------------------------------------------------------
// Alle Werte in diesem Artikel kommen aus dem Promillerechner (Widmark-Formel)
// und dem Alkoholabbau-Rechner der Website und werden beim Build berechnet.
// Der Promillerechner kennt Bier (5 %), Wein (12 %) und Spirituosen (40 %).
// Andere Getränke werden über die Weinzeile eingegeben: x ml mit v % Vol.
// enthalten genau so viel Alkohol wie x × v / 12 ml Wein mit 12 % Vol.
// ---------------------------------------------------------------------------
function runCalc(list: CalculatorDefinition[], slug: string, inputs: Record<string, any>): CalculationResult {
  const calc = list.find((c) => c.slug === slug);
  if (!calc || !calc.calculate) throw new Error(`ratgeber/gluehweinPromille: calculator ${slug} not found`);
  return calc.calculate(inputs) as CalculationResult;
}
function val(r: CalculationResult, id: string): number {
  if (r.primary.id === id) return Number(r.primary.value);
  return Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
}

/** Weinstärke, mit der die Weinzeile des Promillerechners rechnet (12 % Vol.) */
const ENGINE_WINE_VOL = 12;

function widmark(gender: 'male' | 'female', kg: number, wineEquivalentMl: number, spiritsMl = 0, hours = 0.5) {
  const r = runCalc(EXTRA_AUTO_ARBEIT, 'promillerechner-widmark', {
    gender,
    bodyWeightKg: kg,
    beerMl: 0,
    wineMl: wineEquivalentMl,
    spiritsMl,
    hoursSinceStart: hours,
  });
  return {
    current: val(r, 'currentPromille'),
    peak: val(r, 'maxPromille'),
    grams: val(r, 'pureAlcohol'),
    hoursUntilSober: val(r, 'hoursUntilSober'),
  };
}

/** Gramm Reinalkohol eines Getränks (ml, % Vol.), gerechnet vom Promillerechner */
const gramsOf = (ml: number, vol: number) => widmark('male', 80, (ml * vol) / ENGINE_WINE_VOL).grams;
/** Promille für eine Alkoholmenge in Gramm (über die Weinzeile des Rechners) */
const promFor = (gender: 'male' | 'female', kg: number, grams: number, hours = 0.5) =>
  widmark(gender, kg, grams / (gramsOf(1, ENGINE_WINE_VOL)), 0, hours);
const abbau = (gender: 'male' | 'female', grams: number) => {
  const r = runCalc(EXTRA_GESUNDHEIT_FAMILIE, 'alkohol-abbau-rechner', { pureAlcoholGrams: grams, gender });
  return { hours: val(r, 'hoursNeeded'), ratePerHour: val(r, 'rate') };
};

const g1 = (n: number) => `${formatNumber(n, 1)} g`;
const pm = (n: number) => `${formatNumber(n, 2, 2)} ‰`;
const h1 = (n: number) => `${formatNumber(n, 1, 1)} Std.`;
/** Stunden im Fließtext */
const hrs = (n: number) => `${formatNumber(n, 1, 1)} Stunden`;
/** Uhrzeit: Starthour + Stunden, auf Viertelstunden gerundet */
const clock = (startHour: number, hoursAfter: number) => {
  const totalMin = Math.round(((startHour + hoursAfter) * 60) / 15) * 15;
  const m = ((totalMin % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} Uhr`;
};

// Abbaurate des Promillerechners (‰ pro Stunde), aus dem Rechner selbst abgeleitet
const RATE_PROBE = promFor('male', 80, 40);
const ENGINE_RATE = RATE_PROBE.peak / RATE_PROBE.hoursUntilSober;
/** Vorsichtiger Rechenwert für den Abbau (untere Grenze der üblichen Spanne) */
const SAFE_RATE = 0.1;
/** Der Rechner zieht den Abbau ab 30 Minuten nach Trinkbeginn ab */
const ENGINE_LAG_H = 0.5;
// Reduktionsfaktoren r, aus dem Rechner abgeleitet: r = Gramm / (kg × Spitzenwert)
const R_MALE = RATE_PROBE.grams / (80 * RATE_PROBE.peak);
const R_FEMALE_PROBE = promFor('female', 80, 40);
const R_FEMALE = R_FEMALE_PROBE.grams / (80 * R_FEMALE_PROBE.peak);

// Tabelle 1: Alkohol in Gramm je Getränk
const CUP_ML = 200;
const SHOT_ML = 20;
const RUM_VOL = 40;
const AMARETTO_VOL = 25;
const GW_STD_VOL = 10;
const GW_CUP = gramsOf(CUP_ML, GW_STD_VOL);
const RUM_SHOT = gramsOf(SHOT_ML, RUM_VOL);
const AMARETTO_SHOT = gramsOf(SHOT_ML, AMARETTO_VOL);
const GW_RUM = GW_CUP + RUM_SHOT;
const BEER_HALF = gramsOf(500, 5);
const DRINKS: Array<[string, string, number]> = [
  ['Glühwein (8 % Vol.)', '0,2 l', gramsOf(CUP_ML, 8)],
  ['Glühwein (10 % Vol.)', '0,2 l', GW_CUP],
  ['Glühwein (12 % Vol.)', '0,2 l', gramsOf(CUP_ML, 12)],
  [`Glühwein (10 %) mit Schuss Rum (2 cl, ${RUM_VOL} %)`, '0,2 l + 2 cl', GW_RUM],
  [`Glühwein (10 %) mit Amaretto (2 cl, ${AMARETTO_VOL} %)`, '0,2 l + 2 cl', GW_CUP + AMARETTO_SHOT],
  ['Feuerzangenbowle (angenommen 13 % Vol.)', '0,2 l', gramsOf(CUP_ML, 13)],
  ['Eierpunsch (angenommen 7 % Vol.)', '0,2 l', gramsOf(CUP_ML, 7)],
  ['Kinderpunsch (alkoholfrei)', '0,2 l', gramsOf(CUP_ML, 0)],
  ['Zum Vergleich: Bier (5 % Vol.)', '0,5 l', BEER_HALF],
];
const DRINK_TABLE = DRINKS.map(([name, size, g]) => [name, size, g1(g)]);

// Tabelle 2: Promille nach 1 bis 4 Tassen Glühwein (10 %)
const W_KG = 65;
const M_KG = 85;
const CUPS = [1, 2, 3, 4];
const PROM_ROWS = CUPS.map((n) => {
  const g = GW_CUP * n;
  const w = promFor('female', W_KG, g);
  const m = promFor('male', M_KG, g);
  return { n, g, w, m };
});
const PROM_TABLE = PROM_ROWS.map(({ n, g, w, m }) => [
  `${n} ${n === 1 ? 'Tasse' : 'Tassen'}`,
  g1(g),
  pm(w.peak),
  pm(m.peak),
]);
const TIME_TABLE = PROM_ROWS.map(({ n, w, m }) => [
  `${n} ${n === 1 ? 'Tasse' : 'Tassen'}`,
  h1(w.hoursUntilSober),
  h1(w.peak / SAFE_RATE),
  h1(m.hoursUntilSober),
  h1(m.peak / SAFE_RATE),
]);
const W1 = PROM_ROWS[0].w;
const W2 = PROM_ROWS[1].w;
const M2 = PROM_ROWS[1].m;
const W4 = PROM_ROWS[3].w;
const M4 = PROM_ROWS[3].m;

// Rechenbeispiel: Frau, 65 kg, 3 Tassen Glühwein (10 %) ab 18 Uhr
const EX_START = 18;
const EX_CUPS = 3;
const EX_G = GW_CUP * EX_CUPS;
const EX_PEAK = promFor('female', W_KG, EX_G);
const EX_CHECK_H = 4;
const EX_AT_22 = promFor('female', W_KG, EX_G, EX_CHECK_H);
const EX_SOBER_ENGINE_H = ENGINE_LAG_H + EX_PEAK.hoursUntilSober;
const EX_SOBER_SAFE_H = ENGINE_LAG_H + EX_PEAK.peak / SAFE_RATE;
const EX_MORNING_H = 13; // 07:00 Uhr am nächsten Morgen
const EX_MORNING_ENGINE = promFor('female', W_KG, EX_G, EX_MORNING_H).current;
const EX_MORNING_SAFE = Math.max(0, EX_PEAK.peak - (EX_MORNING_H - ENGINE_LAG_H) * SAFE_RATE);

// Alkoholabbau-Rechner (Gramm pro Stunde, Durchschnittswerte)
const AB_W = abbau('female', EX_G);
const AB_M = abbau('male', EX_G);
// Gramm pro Stunde, die einer Abbaurate von 0,1 ‰/h entsprechen (kg × r × 0,1)
const SAFE_G_W = W_KG * R_FEMALE * SAFE_RATE;
const SAFE_G_M = M_KG * R_MALE * SAFE_RATE;

const RATE_TXT = `${formatNumber(ENGINE_RATE, 2, 2)} ‰`;
const SAFE_TXT = `${formatNumber(SAFE_RATE, 1, 1)} ‰`;

export const GLUEHWEIN_PROMILLE_ARTICLE: RatgeberArticle = {
  slug: 'gluehwein-promille-berechnen',
  title: 'Glühwein und Promille: Wie viel Alkohol steckt in einer Tasse, und wie lange dauert der Abbau?',
  metaTitle: 'Glühwein Promille: Alkohol pro Tasse & Abbauzeit',
  metaDescription: `Wie viel Alkohol steckt in einer Tasse Glühwein? Gramm je Getränk, Promille nach 1 bis 4 Tassen, Abbauzeit bis 0,0 ‰ und die Promillegrenzen im Verkehr.`,
  h1: 'Glühwein und Promille: Wie viel Alkohol steckt in einer Tasse?',
  category: 'gesundheit-fitness',
  categoryName: 'Gesundheit & Fitness',
  publishedAt: '2026-11-28',
  updatedAt: '2026-11-28',
  readingTimeMin: 8,
  coverIllustration: {
    src: '/images/ratgeber/gluehwein-promille-berechnen-cover.webp',
    alt: 'Dampfende dunkelrote Keramiktasse ohne Aufdruck und ein schwarzer Autoschlüssel auf einer Holztheke vor unscharfen Lichterketten eines Weihnachtsmarkts',
    caption: 'Nach dem Glühwein auf dem Weihnachtsmarkt gehört der Autoschlüssel nicht in die Hand.',
    width: 1200,
    height: 675,
  },
  author: {
    name: AUTHOR_DISPLAY_NAME,
    role: 'RechenHafen',
  },
  summary: `Eine Tasse Glühwein (0,2 l, ${GW_STD_VOL} % Vol.) enthält rund ${g1(GW_CUP)} reinen Alkohol, fast so viel wie ein halber Liter Bier (${g1(BEER_HALF)}). Mit einem Schuss Rum sind es ${g1(GW_RUM)}. Nach der Widmark-Formel ergibt schon eine Tasse bei einer 65 kg schweren Frau rechnerisch bis zu ${pm(W1.peak)}, nach zwei Tassen ${pm(W2.peak)}. Der Abbau dauert lange: Der Körper schafft nur etwa 0,1 bis 0,2 ‰ pro Stunde, und nichts beschleunigt ihn. Alle Werte sind Schätzungen. Für das Autofahren gilt deshalb nur eine sichere Regel: Wer getrunken hat, fährt nicht.`,
  keyTakeaways: [
    `Gramm Alkohol = Menge in ml × Vol.-% / 100 × 0,8 g/ml. Eine Tasse Glühwein mit 0,2 l und ${GW_STD_VOL} % Vol. enthält ${g1(GW_CUP)}, mit 2 cl Rum (${RUM_VOL} %) ${g1(GW_RUM)}.`,
    `Glühwein muss nach EU-Recht mindestens 7 % Vol. haben und liegt als aromatisiertes weinhaltiges Getränk unter 14,5 % Vol. Wasser darf nicht zugesetzt werden.`,
    `Rechnerische Spitzenwerte nach 2 Tassen: ${pm(W2.peak)} bei einer Frau mit ${W_KG} kg, ${pm(M2.peak)} bei einem Mann mit ${M_KG} kg. Nach 4 Tassen sind es ${pm(W4.peak)} bzw. ${pm(M4.peak)}.`,
    `Bis 0,0 ‰ vergehen bei einem vorsichtigen Abbau von ${SAFE_TXT} pro Stunde nach 4 Tassen rund ${hrs(W4.peak / SAFE_RATE)} (Frau, ${W_KG} kg). Wer abends Glühwein trinkt, kann morgens noch Restalkohol haben.`,
    `Kaffee, frische Luft, Duschen oder ein Katerfrühstück beschleunigen den Abbau nicht. Nur Zeit hilft.`,
    `Ab 0,5 ‰ ist Autofahren eine Ordnungswidrigkeit, mit Ausfallerscheinungen ist es schon ab 0,3 ‰ strafbar, und in der Probezeit sowie unter 21 Jahren gilt 0,0 ‰.`,
  ],
  primaryCalculator: {
    slug: 'promillerechner-widmark',
    title: 'Promillerechner (Widmark-Formel)',
    ctaText: 'Promille nach dem Glühwein schätzen',
    description: 'Geschlecht, Gewicht, Getränke und Zeit seit Trinkbeginn eingeben: Der Rechner schätzt den Promillewert und die Dauer bis 0,0 ‰.',
    badge: 'Widmark-Formel',
  },
  secondaryCalculators: [
    {
      slug: 'alkohol-abbau-rechner',
      title: 'Alkoholabbau-Rechner',
      ctaText: 'Abbauzeit in Stunden schätzen',
      description: 'Aus der getrunkenen Alkoholmenge in Gramm schätzt der Rechner, wie viele Stunden der Abbau ungefähr dauert.',
    },
  ],
  sections: [
    {
      id: 'alkohol-pro-tasse',
      title: 'Wie viel Alkohol steckt in einer Tasse Glühwein?',
      paragraphs: [
        'Wie viel reiner Alkohol in einem Getränk steckt, lässt sich mit einer einfachen Formel ausrechnen: Menge in Millilitern mal Alkoholgehalt in Prozent geteilt durch 100 mal 0,8. Die 0,8 ist die Dichte von Alkohol in Gramm pro Milliliter. Für eine Tasse mit 0,2 Litern Glühwein und 10 % Vol. heißt das: 200 × 0,10 × 0,8 = 16 Gramm.',
        'Die Werte in der Tabelle gehen von 0,2 Litern pro Tasse aus. Viele Becher auf dem Weihnachtsmarkt haben einen Eichstrich bei 0,2 l, manche fassen auch 0,25 l. Bei Feuerzangenbowle und Eierpunsch schwankt der Alkoholgehalt stark mit dem Rezept. Die Prozentwerte dort sind Annahmen, keine Messwerte. Für Amaretto haben wir 25 % Vol. angenommen, je nach Marke liegt der Wert meist zwischen etwa 20 und 28 %.',
      ],
      table: {
        headers: ['Getränk', 'Menge', 'Reiner Alkohol'],
        rows: DRINK_TABLE,
      },
      callout: {
        type: 'info',
        title: 'Was das EU-Recht für Glühwein vorschreibt',
        text: 'Nach der Verordnung (EU) Nr. 251/2014 ist Glühwein ein aromatisiertes weinhaltiges Getränk aus Rot- oder Weißwein, das vor allem mit Zimt und/oder Gewürznelken aromatisiert ist. Der vorhandene Alkoholgehalt muss mindestens 7 % Vol. betragen (Anhang II Teil B Nr. 8). Als aromatisiertes weinhaltiges Getränk liegt er zugleich unter 14,5 % Vol. (Art. 3 Abs. 3). Wasser darf nicht zugesetzt werden. Den genauen Wert finden Sie auf dem Etikett der Flasche, am Stand können Sie danach fragen.',
      },
    },
    {
      id: 'promille-nach-tassen',
      title: 'Promille nach 1, 2, 3 und 4 Tassen',
      paragraphs: [
        `Der Promillerechner schätzt den Blutalkohol mit der Widmark-Formel: Gramm Alkohol geteilt durch Körpergewicht mal Reduktionsfaktor. Der Reduktionsfaktor gibt an, welcher Teil des Körpers den Alkohol aufnimmt. Der Rechner verwendet ${formatNumber(R_MALE, 2, 2)} für Männer und ${formatNumber(R_FEMALE, 2, 2)} für Frauen, weil Frauen im Mittel einen höheren Körperfettanteil haben. Deshalb ergibt die gleiche Menge bei Frauen einen höheren Wert.`,
        `Die Tabelle zeigt den rechnerischen Spitzenwert für Glühwein mit ${GW_STD_VOL} % Vol., so als ob der Alkohol vollständig ins Blut gelangt und noch nichts abgebaut ist. Im echten Leben trinkt man über einen Abend verteilt, und ein Teil des Alkohols erreicht das Blut gar nicht (Resorptionsdefizit, in der Rechtsmedizin oft mit etwa 10 bis 30 % angesetzt). Der Rechner zieht dieses Defizit nicht ab. Umgekehrt können die Werte bei Ihnen auch höher liegen, etwa bei niedrigerem Gewicht, höherem Körperfettanteil oder stärkerem Glühwein.`,
      ],
      table: {
        headers: ['Glühwein (0,2 l, 10 %)', 'Reiner Alkohol', `Frau, ${W_KG} kg`, `Mann, ${M_KG} kg`],
        rows: PROM_TABLE,
      },
      callout: {
        type: 'warning',
        title: 'Unter 0,5 ‰ heißt nicht fahrtüchtig',
        text: `Auch wenn ein Wert in der Tabelle unter 0,5 ‰ liegt: Daraus folgt nicht, dass Sie noch fahren dürfen oder sicher fahren können. Die Werte sind Durchschnittsschätzungen, Ihr tatsächlicher Wert kann höher sein. Schon ab 0,3 ‰ ist eine Fahrt mit Ausfallerscheinungen strafbar, und in der Probezeit und unter 21 Jahren gilt 0,0 ‰. Wer Glühwein getrunken hat, lässt das Auto stehen.`,
      },
    },
    {
      id: 'abbau-dauer',
      title: 'Wie lange dauert der Abbau bis 0,0 ‰?',
      paragraphs: [
        `Der Alkohol wird fast vollständig in der Leber abgebaut, und zwar mit annähernd gleicher Geschwindigkeit, egal wie viel im Blut ist. Der Promillerechner rechnet mit ${RATE_TXT} pro Stunde. Das ist ein Durchschnittswert, der eher auf der günstigen Seite liegt. Je nach Person liegt der Abbau ungefähr zwischen 0,1 und 0,2 ‰ pro Stunde. Wer wissen will, ob am nächsten Morgen noch Restalkohol im Blut sein kann, sollte vorsichtig mit ${SAFE_TXT} pro Stunde rechnen.`,
        'Die Tabelle zeigt die Stunden vom rechnerischen Spitzenwert bis 0,0 ‰, mit dem Wert des Rechners und mit dem vorsichtigen Wert.',
      ],
      table: {
        headers: ['Glühwein (0,2 l, 10 %)', `Frau ${W_KG} kg: ${RATE_TXT}/h`, `Frau ${W_KG} kg: ${SAFE_TXT}/h`, `Mann ${M_KG} kg: ${RATE_TXT}/h`, `Mann ${M_KG} kg: ${SAFE_TXT}/h`],
        rows: TIME_TABLE,
      },
      callout: {
        type: 'tip',
        title: 'Restalkohol am nächsten Morgen',
        text: `Nach 4 Tassen braucht eine Frau mit ${W_KG} kg bei ${SAFE_TXT} pro Stunde rund ${hrs(W4.peak / SAFE_RATE)} bis 0,0 ‰, ein Mann mit ${M_KG} kg rund ${hrs(M4.peak / SAFE_RATE)}. Wer bis spät abends auf dem Weihnachtsmarkt war, kann morgens auf dem Weg zur Arbeit also noch Alkohol im Blut haben, auch nach einer Nacht Schlaf. Planen Sie für den nächsten Morgen Bus, Bahn oder eine Mitfahrt ein.`,
      },
    },
    {
      id: 'promillegrenzen',
      title: 'Promillegrenzen in Deutschland',
      paragraphs: [
        'Für Autofahrerinnen und Autofahrer gibt es mehrere Grenzen. Die 0,5-Promille-Grenze steht im Straßenverkehrsgesetz, die Grenzen für Straftaten haben Gerichte aus § 316 StGB entwickelt.',
      ],
      table: {
        headers: ['Grenze', 'Gilt für', 'Folge', 'Grundlage'],
        rows: [
          ['0,0 ‰', 'Fahranfänger in der Probezeit und alle unter 21 Jahren', 'Ordnungswidrigkeit schon beim Trinken vor oder während der Fahrt', '§ 24c StVG'],
          ['ab 0,3 ‰', 'alle Fahrzeugführer, wenn Ausfallerscheinungen dazukommen (z. B. Schlangenlinien, Unfall)', 'Straftat (relative Fahruntüchtigkeit)', '§ 316 StGB, Rechtsprechung'],
          ['ab 0,5 ‰', 'Kraftfahrzeuge, auch E-Scooter', 'Ordnungswidrigkeit, Geldbuße bis 3.000 €, in der Regel Fahrverbot', '§ 24a StVG'],
          ['ab 1,1 ‰', 'Kraftfahrzeuge', 'Straftat, auch ohne Ausfallerscheinungen (absolute Fahruntüchtigkeit)', '§ 316 StGB, Rechtsprechung'],
          ['ab 1,6 ‰', 'Radfahrerinnen und Radfahrer', 'Straftat (absolute Fahruntüchtigkeit)', '§ 316 StGB, Rechtsprechung'],
        ],
      },
      callout: {
        type: 'info',
        title: 'E-Scooter zählen als Kraftfahrzeuge',
        text: 'E-Scooter sind nach § 1 der Elektrokleinstfahrzeuge-Verordnung Kraftfahrzeuge. Es gelten dieselben Promillegrenzen wie für das Auto, auch 0,0 ‰ in der Probezeit und unter 21. Und auf dem Fahrrad ist man unter 1,6 ‰ nicht auf der sicheren Seite: Mit Ausfallerscheinungen kann schon ab 0,3 ‰ eine Straftat vorliegen.',
      },
    },
    {
      id: 'mythen',
      title: 'Was beim Abbau nicht hilft',
      paragraphs: [
        'Kaffee macht wacher, aber nicht nüchterner. Das Koffein ändert nichts daran, wie schnell die Leber den Alkohol abbaut. Gleiches gilt für frische Luft, eine kalte Dusche oder Bewegung: Man fühlt sich vielleicht klarer, der Promillewert sinkt dadurch aber nicht schneller.',
        'Essen hilft vor allem vorher. Wer mit vollem Magen trinkt, nimmt den Alkohol langsamer auf, der Spitzenwert fällt oft niedriger aus. Die Bratwurst nach dem dritten Glühwein oder das Katerfrühstück am nächsten Morgen beschleunigen den Abbau dagegen nicht.',
        'Oft heißt es, warme und süße Getränke gingen besonders schnell ins Blut. Belastbare Zahlen dazu, die sich in Promille ausdrücken ließen, gibt es kaum. Gut belegt ist etwas anderes: Zucker und Gewürze überdecken den Geschmack des Alkohols, und in der Kälte trinkt man ein warmes Getränk schneller aus. So werden es leicht mehr Tassen als geplant. Und das warme Gefühl täuscht: Alkohol erweitert die Blutgefäße in der Haut, der Körper verliert dadurch eher mehr Wärme.',
        'Und schließlich: Die Widmark-Formel liefert eine Schätzung. Körperbau, Trinkgeschwindigkeit, Mageninhalt und Medikamente beeinflussen den tatsächlichen Wert. Kein Rechner kann sagen, ob Sie fahrtüchtig sind.',
      ],
    },
    {
      id: 'sicher-nach-hause',
      title: 'Gut nach Hause kommen',
      paragraphs: [
        'Klären Sie die Frage vor dem ersten Becher: Wer fährt, trinkt Kinderpunsch. Alle anderen nehmen Bus, Bahn oder Taxi. Wer mehr getrunken hat als geplant, lässt das Auto stehen und holt es erst ab, wenn der Alkohol sicher abgebaut ist.',
      ],
    },
  ],
  workedExample: {
    title: `Rechenbeispiel: ${EX_CUPS} Tassen Glühwein ab ${EX_START} Uhr`,
    scenario: `Eine Frau mit ${W_KG} kg trinkt ab ${EX_START}:00 Uhr auf dem Weihnachtsmarkt ${EX_CUPS} Tassen Glühwein mit je 0,2 l und ${GW_STD_VOL} % Vol. Wie hoch ist ihr Promillewert, und wann ist der Alkohol abgebaut?`,
    formula: 'Promille = Gramm Alkohol / (Körpergewicht in kg × Reduktionsfaktor) − Abbau pro Stunde × Stunden',
    steps: [
      {
        label: 'Schritt 1: Reiner Alkohol',
        calculation: `${EX_CUPS} × ${CUP_ML} ml × ${formatNumber(GW_STD_VOL / 100, 2, 2)} × 0,8 g/ml = ${g1(EX_G)}`,
      },
      {
        label: 'Schritt 2: Rechnerischer Spitzenwert',
        calculation: `${g1(EX_G)} / (${W_KG} kg × ${formatNumber(R_FEMALE, 2, 2)}) = ${pm(EX_PEAK.peak)}`,
        note: 'Ohne Abbau und ohne Resorptionsdefizit, so als ob alles auf einmal getrunken worden wäre.',
      },
      {
        label: `Schritt 3: Wert um ${EX_START + EX_CHECK_H}:00 Uhr`,
        calculation: `${pm(EX_PEAK.peak)} − ${formatNumber(EX_CHECK_H - ENGINE_LAG_H, 1, 1)} Std. × ${RATE_TXT} = ${pm(EX_AT_22.current)}`,
        note: 'Der Promillerechner zieht den Abbau ab 30 Minuten nach Trinkbeginn ab.',
      },
      {
        label: 'Schritt 4: Wann sind 0,0 ‰ erreicht?',
        calculation: `Mit ${RATE_TXT}/h: ${pm(EX_PEAK.peak)} / ${RATE_TXT} = ${hrs(EX_PEAK.hoursUntilSober)} nach dem Spitzenwert, also gegen ${clock(EX_START, EX_SOBER_ENGINE_H)}. Mit ${SAFE_TXT}/h: ${hrs(EX_PEAK.peak / SAFE_RATE)}, also gegen ${clock(EX_START, EX_SOBER_SAFE_H)}.`,
      },
      {
        label: 'Schritt 5: Am nächsten Morgen um 07:00 Uhr',
        calculation: `Mit ${RATE_TXT}/h: ${pm(EX_MORNING_ENGINE)}. Mit ${SAFE_TXT}/h: ${pm(EX_MORNING_SAFE)}.`,
        note: 'Bei langsamem Abbau ist um 7 Uhr noch Alkohol im Blut.',
      },
    ],
    resultSummary: `Drei Tassen Glühwein ergeben bei einer Frau mit ${W_KG} kg rechnerisch bis zu ${pm(EX_PEAK.peak)}. Mit dem Durchschnittswert des Rechners wäre der Alkohol gegen ${clock(EX_START, EX_SOBER_ENGINE_H)} abgebaut, mit dem vorsichtigen Wert erst gegen ${clock(EX_START, EX_SOBER_SAFE_H)}. Wer am nächsten Morgen früh fahren muss, kann also noch Restalkohol haben. Am Abend selbst gilt ohnehin: Nach drei Tassen fährt man nicht.`,
  },
  commonMistakes: [
    {
      mistake: 'Glühwein wie ein Glas Wein verbuchen und die Tassengröße unterschätzen.',
      correction: `Eine Tasse mit 0,2 l enthält mit ${GW_STD_VOL} % Vol. ${g1(GW_CUP)} Alkohol, fast so viel wie ein halber Liter Bier. Mit Schuss sind es ${g1(GW_RUM)}. Zählen Sie jede Tasse, auch die „letzte“.`,
    },
    {
      mistake: 'Aus einem Rechnerwert unter 0,5 ‰ ableiten, dass man noch fahren darf.',
      correction: 'Der Wert ist eine Schätzung, der echte Wert kann höher sein. Mit Ausfallerscheinungen ist eine Fahrt schon ab 0,3 ‰ strafbar, in der Probezeit und unter 21 gilt 0,0 ‰. Die einzig verlässliche Regel: nach Alkohol nicht fahren.',
    },
    {
      mistake: 'Nach dem Ausschlafen davon ausgehen, dass der Alkohol weg ist.',
      correction: `Schlaf beschleunigt den Abbau nicht. Rechnen Sie für den nächsten Morgen vorsichtig mit ${SAFE_TXT} pro Stunde ab dem Spitzenwert.`,
    },
  ],
  faqs: [
    {
      question: 'Wie viel Alkohol hat eine Tasse Glühwein?',
      answer: `Eine Tasse mit 0,2 l und ${GW_STD_VOL} % Vol. enthält ${g1(GW_CUP)} reinen Alkohol. Glühwein muss mindestens 7 % Vol. haben und liegt unter 14,5 % Vol. Bei 8 % sind es ${g1(gramsOf(CUP_ML, 8))}, bei 12 % ${g1(gramsOf(CUP_ML, 12))}.`,
    },
    {
      question: 'Wie viel Promille hat man nach einem Glühwein?',
      answer: `Rechnerisch bis zu ${pm(W1.peak)} bei einer Frau mit ${W_KG} kg und bis zu ${pm(PROM_ROWS[0].m.peak)} bei einem Mann mit ${M_KG} kg (Widmark-Formel, Glühwein mit ${GW_STD_VOL} % Vol., ohne Abbau). Der tatsächliche Wert kann abweichen, nach oben wie nach unten. Ein Wert unter 0,5 ‰ ist kein Freibrief zum Fahren.`,
    },
    {
      question: 'Wie lange dauert es, bis ein Glühwein abgebaut ist?',
      answer: `Für eine Tasse mit ${GW_STD_VOL} % Vol. rechnet der Promillerechner bei einer Frau mit ${W_KG} kg mit ${hrs(W1.hoursUntilSober)} bis 0,0 ‰, mit dem vorsichtigen Wert von ${SAFE_TXT} pro Stunde mit ${hrs(W1.peak / SAFE_RATE)}. Bei einem Mann mit ${M_KG} kg sind es ${hrs(PROM_ROWS[0].m.hoursUntilSober)} bzw. ${hrs(PROM_ROWS[0].m.peak / SAFE_RATE)}.`,
    },
    {
      question: 'Wie viel Gramm Alkohol baut der Körper pro Stunde ab?',
      answer: `Der Alkoholabbau-Rechner rechnet mit Durchschnittswerten von ${formatNumber(AB_W.ratePerHour, 0)} g pro Stunde für Frauen und ${formatNumber(AB_M.ratePerHour, 0)} g für Männer. ${EX_CUPS} Tassen Glühwein (${g1(EX_G)}) wären damit nach ${hrs(AB_W.hours)} bzw. ${hrs(AB_M.hours)} abgebaut. Bei einem langsamen Abbau von ${SAFE_TXT} pro Stunde schafft eine Frau mit ${W_KG} kg aber nur rund ${g1(SAFE_G_W)} pro Stunde, ein Mann mit ${M_KG} kg rund ${g1(SAFE_G_M)}. Für die Frage nach dem Restalkohol ist der vorsichtige Wert die sicherere Grundlage.`,
    },
    {
      question: 'Gilt für E-Scooter dieselbe Promillegrenze wie für das Auto?',
      answer: 'Ja. E-Scooter sind Kraftfahrzeuge im Sinne der Elektrokleinstfahrzeuge-Verordnung. Ab 0,5 ‰ ist die Fahrt eine Ordnungswidrigkeit nach § 24a StVG, in der Probezeit und unter 21 gilt 0,0 ‰ (§ 24c StVG), und mit Ausfallerscheinungen oder ab 1,1 ‰ ist sie strafbar.',
    },
    {
      question: 'Darf ich nach Glühwein mit dem Fahrrad nach Hause fahren?',
      answer: 'Für Radfahrende liegt die Grenze der absoluten Fahruntüchtigkeit nach der Rechtsprechung bei 1,6 ‰. Das ist keine Erlaubnis darunter: Mit Ausfallerscheinungen ist die Fahrt schon ab 0,3 ‰ strafbar. Nach mehreren Tassen ist Schieben oder der Bus die bessere Wahl.',
    },
  ],
  officialSources: [
    {
      title: '§ 24a StVG',
      citation: '0,5-Promille-Grenze für Kraftfahrzeugführer',
      url: 'https://www.gesetze-im-internet.de/stvg/__24a.html',
    },
    {
      title: '§ 24c StVG',
      citation: 'Alkohol- und Cannabisverbot für Fahranfänger und Fahranfängerinnen',
      url: 'https://www.gesetze-im-internet.de/stvg/__24c.html',
    },
    {
      title: '§ 316 StGB',
      citation: 'Trunkenheit im Verkehr',
      url: 'https://www.gesetze-im-internet.de/stgb/__316.html',
    },
    {
      title: 'Verordnung (EU) Nr. 251/2014',
      citation: 'Aromatisierte Weinerzeugnisse, Art. 3 Abs. 3 und Anhang II Teil B Nr. 8 (Glühwein)',
      url: 'https://eur-lex.europa.eu/eli/reg/2014/251/oj',
    },
    {
      title: '§ 1 eKFV',
      citation: 'Elektrokleinstfahrzeuge als Kraftfahrzeuge',
      url: 'https://www.gesetze-im-internet.de/ekfv/__1.html',
    },
  ],
  relatedArticleSlugs: ['weihnachtsgeld-netto-berechnen-2026', 'pendelkosten-monat-berechnen'],
};
