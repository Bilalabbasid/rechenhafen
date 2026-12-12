import { AUTHOR_DISPLAY_NAME } from '@/config/site-owner';
import { RatgeberArticle } from '@/types/ratgeber';
import { CalculationResult, CalculatorDefinition } from '@/types/calculator';
import { GESUNDHEIT_CALCULATORS } from '@/data/calculators/gesundheit';
import { EXTRA_GESUNDHEIT_FAMILIE } from '@/data/calculators/extra/gesundheitFamilie';
import { formatNumber } from '@/lib/formatters';

// ---------------------------------------------------------------------------
// Alle Werte in diesem Artikel kommen aus den Rechnern der Website und werden beim
// Build berechnet: Kalorienbedarf-Rechner (Mifflin-St Jeor, PAL-Werte 1,2 bis 2,0,
// Ziel „Abnehmen“ = Gesamtumsatz − 500 kcal, nie unter 1.200 kcal), BMI-Rechner und
// Schritte-Rechner. Die 7.000-kcal-Regel ist eine grobe, statische Faustregel und
// wird im Text ausdrücklich so bezeichnet.
// ---------------------------------------------------------------------------
function runCalc(list: CalculatorDefinition[], slug: string, inputs: Record<string, any>): CalculationResult {
  const calc = list.find((c) => c.slug === slug);
  if (!calc || !calc.calculate) throw new Error(`ratgeber/kaloriendefizit: calculator ${slug} not found`);
  return calc.calculate(inputs) as CalculationResult;
}
function val(r: CalculationResult, id: string): number {
  if (r.primary.id === id) return Number(r.primary.value);
  return Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
}
function txt(r: CalculationResult, id: string): string {
  if (r.primary.id === id) return String(r.primary.formattedValue);
  return String(r.secondary?.find((x) => x.id === id)?.formattedValue ?? '');
}

type Gender = 'male' | 'female';
interface Need {
  bmr: number;
  tdee: number;
  lose: number;
  warning?: string;
}
/** Kalorienbedarf-Rechner mit Mifflin-St Jeor, ohne zusätzliche Sportkalorien */
function need(gender: Gender, age: number, weight: number, height: number, pal: number, goal: 'maintain' | 'lose' = 'lose'): Need {
  const r = runCalc(GESUNDHEIT_CALCULATORS, 'kalorienbedarf-rechner', {
    formula: 'mifflin',
    gender,
    age,
    weight,
    height,
    activityLevel: pal.toFixed(1),
    sportKcalPerDay: 0,
    goal,
  });
  if (r.error) throw new Error(`ratgeber/kaloriendefizit: ${r.error}`);
  return { bmr: val(r, 'bmr'), tdee: val(r, 'tdee'), lose: val(r, 'deficit'), warning: r.warning };
}

const kcal = (n: number) => `${formatNumber(n, 0)} kcal`;
const kg1 = (n: number) => `${formatNumber(n, 1, 1)} kg`;
const kg2 = (n: number) => `${formatNumber(n, 2, 2)} kg`;
const dec1 = (n: number) => formatNumber(n, 1, 1);

// Faustregeln (statisch), nur als grobe Schätzung verwendet
const KCAL_PER_KG = 7000;
const LB_IN_KG = 0.45359237;
const KCAL_PER_KG_US = 3500 / LB_IN_KG; // 3.500 kcal pro Pfund, umgerechnet auf 1 kg

// PAL-Stufen, die der Kalorienbedarf-Rechner anbietet und für die die DGE Richtwerte nennt
const PALS = [1.4, 1.6, 1.8];
const PAL_TXT = (p: number) => `PAL ${dec1(p)}`;

// Tabelle 1: Grundumsatz und Gesamtumsatz
const AGE = 35;
const W_CM = 165;
const M_CM = 180;
const PEOPLE: Array<[string, Gender, number, number]> = [
  ['Frau', 'female', 60, W_CM],
  ['Frau', 'female', 70, W_CM],
  ['Frau', 'female', 80, W_CM],
  ['Mann', 'male', 75, M_CM],
  ['Mann', 'male', 85, M_CM],
  ['Mann', 'male', 95, M_CM],
];
const label = ([who, , kg, cm]: [string, Gender, number, number]) => `${who}, ${kg} kg, ${cm} cm`;
const TDEE_TABLE = PEOPLE.map((p) => {
  const [, g, kg, cm] = p;
  const base = need(g, AGE, kg, cm, 1.4);
  return [label(p), kcal(base.bmr), ...PALS.map((pal) => kcal(need(g, AGE, kg, cm, pal).tdee))];
});
const BMR_SHARE_14 = 100 / 1.4;

// Tabelle 2: Kalorienziel bei 300 und 500 kcal Defizit (PAL 1,4)
const DEF_LOW = 300;
const TARGET_ROWS = PEOPLE.map((p) => {
  const [, g, kg, cm] = p;
  const n = need(g, AGE, kg, cm, 1.4);
  return { p, n, low: n.tdee - DEF_LOW, gap500: n.lose - n.bmr };
});
const TARGET_TABLE = TARGET_ROWS.map(({ p, n, low, gap500 }) => [
  label(p),
  kcal(n.tdee),
  kcal(low),
  kcal(n.lose),
  kcal(n.bmr),
  `${gap500 >= 0 ? '+' : '−'}${kcal(Math.abs(gap500))}`,
]);
const SMALL = TARGET_ROWS[0]; // Frau, 60 kg
const BIG = TARGET_ROWS[5]; // Mann, 95 kg
const ENGINE_DEFICIT = SMALL.n.tdee - SMALL.n.lose; // 500 kcal laut Rechner

// Tabelle 3: Rechnerische Abnahme nach der 7.000-kcal-Regel
const DEFICITS = [300, 400, 500];
const STATIC_TABLE = DEFICITS.map((d) => [
  kcal(d),
  kcal(d * 7),
  kg2((d * 7) / KCAL_PER_KG),
  kg1((d * 30) / KCAL_PER_KG),
  kg1((d * 7 * 12) / KCAL_PER_KG),
]);
const WEEK_500 = (500 * 7) / KCAL_PER_KG;
const WEEK_300 = (300 * 7) / KCAL_PER_KG;
const MONTH_500 = (500 * 30) / KCAL_PER_KG;

// Rechenbeispiel: Frau, 38 Jahre, 168 cm, 78 kg, Bürojob (PAL 1,4)
const EX_AGE = 38;
const EX_CM = 168;
const EX_KG = 78;
const EX_PAL = 1.4;
const EX = need('female', EX_AGE, EX_KG, EX_CM, EX_PAL);
const EX_DEF = EX.tdee - EX.lose;
const EX_WEEK = (EX_DEF * 7) / KCAL_PER_KG;
const EX_MONTH = (EX_DEF * 30) / KCAL_PER_KG;
const EX_LOST = 5;
const EX_LATER = need('female', EX_AGE, EX_KG - EX_LOST, EX_CM, EX_PAL);
const EX_LATER_DEF = EX_LATER.tdee - EX.lose;
const EX_DROP = EX.tdee - EX_LATER.tdee;
const EX_BMI = runCalc(GESUNDHEIT_CALCULATORS, 'bmi-rechner', { unitSystem: 'metric', weight: EX_KG, height: EX_CM, age: EX_AGE, bodyFrame: 'medium' });
const EX_BMI_LATER = runCalc(GESUNDHEIT_CALCULATORS, 'bmi-rechner', { unitSystem: 'metric', weight: EX_KG - EX_LOST, height: EX_CM, age: EX_AGE, bodyFrame: 'medium' });
const bmiTxt = (r: CalculationResult) => formatNumber(val(r, 'bmi'), 1, 1);

// Bewegung im Alltag: 3.000 zusätzliche Schritte (Schritte-Rechner)
const EXTRA_STEPS = 3000;
const STEPS = runCalc(EXTRA_GESUNDHEIT_FAMILIE, 'schritt-distanz-kalorien-rechner', { stepsCount: EXTRA_STEPS, heightCm: EX_CM, weightKg: EX_KG });
const STEPS_KCAL = val(STEPS, 'burnedKcal');
const STEPS_KM = val(STEPS, 'distanceKm');

// Eiweiß nach DGE (0,8 g je kg Normalgewicht, ab 65 Jahren 1,0 g)
const PROT_PER_KG = 0.8;
const EX_PROT_REF_KG = 65;

export const KALORIENDEFIZIT_ARTICLE: RatgeberArticle = {
  slug: 'kaloriendefizit-berechnen',
  title: 'Kaloriendefizit berechnen: Wie viel weniger essen, um im neuen Jahr abzunehmen?',
  metaTitle: 'Kaloriendefizit berechnen: Wie viel weniger essen?',
  metaDescription: `Kaloriendefizit berechnen: Grundumsatz, Gesamtumsatz mit PAL, 300 bis 500 kcal weniger pro Tag und was das pro Woche wirklich bringt. Mit Tabellen.`,
  h1: 'Kaloriendefizit berechnen: Wie viel weniger essen zum Abnehmen?',
  category: 'gesundheit-fitness',
  categoryName: 'Gesundheit & Fitness',
  publishedAt: '2026-12-11',
  updatedAt: '2026-12-11',
  readingTimeMin: 9,
  coverIllustration: {
    src: '/images/ratgeber/kaloriendefizit-berechnen-cover.webp',
    alt: 'Schüssel mit Gemüse, Vollkorngetreide, Avocado und Geflügel neben einem Glas Wasser auf einem Holztisch, im Hintergrund graue Laufschuhe auf einer Bank',
    caption: 'Ausgewogene Mahlzeiten und regelmäßige Bewegung helfen dabei, ein moderates Kaloriendefizit im Alltag einzuhalten.',
    width: 1200,
    height: 675,
  },
  author: {
    name: AUTHOR_DISPLAY_NAME,
    role: 'RechenHafen',
  },
  summary: `Abnehmen funktioniert über ein Kaloriendefizit: Sie essen etwas weniger, als Ihr Körper verbraucht. Den Verbrauch schätzen Sie mit dem Grundumsatz nach Mifflin-St Jeor mal PAL-Wert. Ein Defizit von 300 bis 500 kcal pro Tag ist für die meisten gut durchzuhalten und ergibt nach der groben 7.000-kcal-Regel ${kg2(WEEK_300)} bis ${kg2(WEEK_500)} pro Woche. Weil der Verbrauch mit dem Gewicht sinkt, wird die Abnahme mit der Zeit langsamer.`,
  keyTakeaways: [
    `Grundumsatz (Mifflin-St Jeor) = 10 × kg + 6,25 × cm − 5 × Alter + 5 (Männer) bzw. − 161 (Frauen). Gesamtumsatz = Grundumsatz × PAL. Bei PAL 1,4 macht der Grundumsatz rund ${formatNumber(BMR_SHARE_14, 0)} % des Verbrauchs aus.`,
    `300 bis 500 kcal weniger pro Tag gelten als moderat. Die Verbraucherzentrale nennt rund 500 kcal und rät zu höchstens etwa 0,5 kg pro Woche.`,
    `„7.000 kcal ≈ 1 kg“ ergibt bei 500 kcal Defizit ${kg2(WEEK_500)} pro Woche und ${kg1(MONTH_500)} in 30 Tagen. Das ist eine grobe Obergrenze, keine Prognose.`,
    `Bei kleinen, leichten Menschen liegt das Ziel mit 500 kcal Defizit nahe am Grundumsatz: bei einer Frau mit 60 kg und ${W_CM} cm (PAL 1,4) nur ${kcal(Math.abs(SMALL.gap500))} darüber. Dann lieber weniger Defizit und mehr Bewegung.`,
    `Wer schwanger ist, stillt, Diabetes oder eine Essstörung hat, bespricht das Abnehmen vorher mit der Hausarztpraxis.`,
  ],
  primaryCalculator: {
    slug: 'kalorienbedarf-rechner',
    title: 'Kalorienbedarf-Rechner (Grundumsatz, PAL-Wert & Gesamtumsatz)',
    ctaText: 'Kalorienbedarf und Kalorienziel berechnen',
    description: 'Alter, Größe, Gewicht und PAL-Wert eingeben: Der Rechner zeigt Grundumsatz, Gesamtumsatz und das Kalorienziel zum Abnehmen (−500 kcal, nie unter 1.200 kcal).',
    badge: 'Mifflin-St Jeor',
  },
  secondaryCalculators: [
    {
      slug: 'bmi-rechner',
      title: 'BMI-Rechner',
      ctaText: 'BMI und Normalgewicht prüfen',
      description: 'Zeigt Ihren BMI nach WHO und den Normalgewichtsbereich für Ihre Körpergröße, als Orientierung für ein realistisches Ziel.',
    },
    {
      slug: 'schritt-distanz-kalorien-rechner',
      title: 'Schritte-Rechner (Schritte in km & Kalorien)',
      ctaText: 'Kalorien für zusätzliche Schritte schätzen',
      description: 'Rechnet Schritte in Kilometer und geschätzte Kalorien um. Hilfreich, um mehr Bewegung im Alltag einzuplanen.',
    },
  ],
  sections: [
    {
      id: 'grundumsatz-gesamtumsatz',
      title: 'Grundumsatz und Gesamtumsatz: Wie viel verbrauchen Sie?',
      paragraphs: [
        'Der Grundumsatz ist die Energie, die Ihr Körper in völliger Ruhe braucht: für Atmung, Herzschlag, Gehirn und Körpertemperatur. Der Kalorienbedarf-Rechner schätzt ihn mit der Formel nach Mifflin-St Jeor, die 1990 an knapp 500 gesunden Erwachsenen entwickelt wurde: 10 × Gewicht in kg + 6,25 × Größe in cm − 5 × Alter, dazu + 5 bei Männern und − 161 bei Frauen.',
        'Dazu kommt alles, was Sie im Alltag tun, vom Gehen bis zum Sport. Zusammen ergibt das den Gesamtumsatz = Grundumsatz × PAL (Physical Activity Level). Die Deutsche Gesellschaft für Ernährung (DGE) nennt ihre Richtwerte für PAL 1,4, 1,6 und 1,8. Im Rechner steht 1,4 für einen Bürojob mit wenig Bewegung in der Freizeit, 1,6 für sitzende Arbeit mit zeitweisem Gehen oder Stehen und 1,8 für überwiegend gehende oder stehende Tätigkeiten.',
        `Die Tabelle zeigt Werte für 35-jährige Frauen mit ${W_CM} cm und Männer mit ${M_CM} cm, ohne Sportkalorien.`,
      ],
      table: {
        headers: ['Person (35 Jahre)', 'Grundumsatz', ...PALS.map(PAL_TXT)],
        rows: TDEE_TABLE,
      },
      callout: {
        type: 'info',
        title: 'Eine Formel ist eine Schätzung',
        text: 'Die Formel liefert einen Durchschnittswert. Ihr echter Verbrauch kann darüber oder darunter liegen, etwa durch mehr oder weniger Muskelmasse. Nehmen Sie den Wert als Startpunkt und prüfen Sie nach einigen Wochen, ob Ihr Gewicht sich wie geplant entwickelt.',
      },
    },
    {
      id: 'defizit-planen',
      title: 'Wie groß sollte das Kaloriendefizit sein?',
      paragraphs: [
        'Ein Defizit von 300 bis 500 kcal pro Tag lässt sich meist umsetzen, ohne ständig hungrig zu sein. Laut Verbraucherzentrale reichen bei den meisten Menschen rund 500 kcal weniger pro Tag, der britische Gesundheitsdienst NHS nennt rund 600 kcal. Größere Defizite bringen anfangs mehr, sind aber schwerer durchzuhalten.',
        `Der Kalorienbedarf-Rechner zieht beim Ziel „Abnehmen“ ${kcal(ENGINE_DEFICIT)} vom Gesamtumsatz ab, nie unter 1.200 kcal, und warnt, wenn das Ziel unter dem Grundumsatz liegt. Die Tabelle zeigt den Spielraum (PAL 1,4, ohne Sport).`,
      ],
      table: {
        headers: ['Person (35 Jahre)', 'Gesamtumsatz', `Ziel −${DEF_LOW} kcal`, `Ziel −${ENGINE_DEFICIT} kcal`, 'Grundumsatz', 'Abstand (−500) zum Grundumsatz'],
        rows: TARGET_TABLE,
      },
      callout: {
        type: 'warning',
        title: 'Nicht dauerhaft unter den Grundumsatz',
        text: `Für eine Frau mit 60 kg liegen ${kcal(SMALL.n.lose)} nur ${kcal(Math.abs(SMALL.gap500))} über dem Grundumsatz, beim Mann mit 95 kg sind es ${kcal(BIG.gap500)}. Wer dauerhaft unter dem Grundumsatz isst, bekommt schwer genug Nährstoffe und hält kaum durch. Wählen Sie dann ein kleineres Defizit und bewegen Sie sich mehr. Ein noch niedrigeres Ziel gehört in ärztliche oder ernährungstherapeutische Begleitung.`,
      },
    },
    {
      id: 'pro-woche-und-monat',
      title: 'Was bringt das Defizit pro Woche und pro Monat?',
      paragraphs: [
        `Oft heißt es: 7.000 kcal Defizit entsprechen 1 kg Körpergewicht (die amerikanische Regel „3.500 kcal pro Pfund“ entspricht rund ${formatNumber(KCAL_PER_KG_US, 0)} kcal pro kg). Die Tabelle zeigt, was die Regel bei gleichbleibendem Defizit ergibt.`,
      ],
      table: {
        headers: ['Defizit pro Tag', 'Defizit pro Woche', 'pro Woche (7.000-kcal-Regel)', 'in 30 Tagen', 'in 12 Wochen'],
        rows: STATIC_TABLE,
      },
      subsections: [
        {
          title: 'Warum die echte Abnahme langsamer wird',
          paragraphs: [
            'Die Regel tut so, als bliebe Ihr Verbrauch gleich und als bestünde jedes verlorene Kilo aus reinem Fett. Beides stimmt nicht. In der ersten Woche leeren sich die Glykogenspeicher (gespeicherte Kohlenhydrate), an die Wasser gebunden ist. Die Waage zeigt dann oft mehr, als die Kalorien erklären, doch Wasser ist kein Fett. Danach verlieren Sie neben Fett auch etwas fettfreie Masse, etwa Muskeln.',
            'Vor allem sinkt der Verbrauch mit jedem Kilo, und der Körper passt sich zusätzlich an. Das gleiche Essen ergibt dann ein kleineres Defizit. Ein Team um Kevin Hall (US-Gesundheitsbehörde NIH) zeigte 2011 im Fachjournal The Lancet, dass die starre Regel die Abnahme im ersten Jahr etwa doppelt so hoch ansetzt wie ihr dynamisches Modell. Danach pendelt sich das Gewicht nach einer dauerhaften Änderung der Zufuhr langsam neu ein: etwa zur Hälfte nach rund einem Jahr, zu 95 % nach etwa drei Jahren. Auf diesem Modell beruht der Body Weight Planner der NIH.',
          ],
          callout: {
            type: 'tip',
            title: 'So nutzen Sie die Tabelle',
            text: 'Sehen Sie die Werte als Obergrenze für die ersten Wochen. Wiegen Sie sich etwa einmal pro Woche zur gleichen Zeit und achten Sie auf den Trend. Tägliche Schwankungen um ein Kilo sind normal und meist Wasser.',
          },
        },
      ],
    },
    {
      id: 'eiweiss-saettigung',
      title: 'Satt bleiben: Eiweiß, Ballaststoffe und Gewohnheiten',
      paragraphs: [
        `Ein Defizit hält nur, wer nicht dauernd hungrig ist. Eiweiß hilft dabei und schützt zusammen mit Bewegung die Muskulatur. Die DGE empfiehlt Erwachsenen von 19 bis unter 65 Jahren ${formatNumber(PROT_PER_KG, 1, 1)} g Eiweiß pro kg Körpergewicht und Tag, ab 65 Jahren schätzt sie 1,0 g. Bei Übergewicht gilt der Wert für das Normalgewicht: Bei einem Normalgewicht um ${EX_PROT_REF_KG} kg sind das rund ${formatNumber(EX_PROT_REF_KG * PROT_PER_KG, 0)} g am Tag.`,
        'Die Verbraucherzentrale nennt Hülsenfrüchte, Vollkornprodukte, Milchprodukte und Nüsse als gut sättigend. Viel Gemüse bringt Volumen bei wenig Kalorien. Saft, Limonade und süße Kaffeegetränke liefern dagegen Kalorien, ohne satt zu machen. Pulver, Pillen oder Spezialprodukte brauchen Sie nicht, feste Mahlzeiten und kleinere Portionen helfen mehr.',
      ],
    },
    {
      id: 'bewegung-neat',
      title: 'Bewegung im Alltag zählt mit',
      paragraphs: [
        `Das Defizit muss nicht nur vom Teller kommen. Neben Sport zählt die Bewegung im Alltag, oft NEAT genannt (Non-Exercise Activity Thermogenesis): Gehen, Treppensteigen, Stehen, Radfahren zur Arbeit. Laut Schritte-Rechner sind ${formatNumber(EXTRA_STEPS, 0)} zusätzliche Schritte am Tag bei ${EX_CM} cm rund ${formatNumber(STEPS_KM, 1, 1)} km und verbrauchen bei ${EX_KG} kg geschätzt ${kcal(STEPS_KCAL)}.`,
        'Die Verbraucherzentrale empfiehlt mindestens 30 Minuten Bewegung am Tag und eine Mischung aus Ausdauer- und Krafttraining. Krafttraining hilft, beim Abnehmen möglichst wenig Muskulatur zu verlieren. Im Kalorienbedarf-Rechner wählen Sie für regelmäßigen Sport entweder eine PAL-Stufe höher oder tragen die Sportkalorien ein, nicht beides.',
      ],
    },
    {
      id: 'realistische-ziele',
      title: 'Realistische Ziele für das neue Jahr',
      paragraphs: [
        'Gute Vorsätze scheitern selten am Rechnen, sondern an zu großen Zielen. Setzen Sie sich ein erstes Etappenziel von wenigen Kilo. Laut Verbraucherzentrale sollten es nicht mehr als etwa 0,5 kg pro Woche sein, schnellerer Gewichtsverlust führt häufig zum Jo-Jo-Effekt.',
        'Berechnen Sie Ihren Bedarf nach etwa 3 bis 5 kg Abnahme neu. Der BMI-Rechner zeigt den Normalgewichtsbereich für Ihre Größe, als Orientierung, nicht als Pflicht. Eine Woche ohne Fortschritt ist kein Scheitern.',
      ],
    },
    {
      id: 'aerztlicher-rat',
      title: 'Wann Sie vorher ärztlichen Rat einholen sollten',
      paragraphs: [
        'Ein Rechner kennt Ihre Gesundheit nicht. Sprechen Sie vor einer Diät mit Ihrer Hausarztpraxis, wenn Sie schwanger sind oder stillen, Diabetes oder eine andere chronische Erkrankung haben, regelmäßig Medikamente nehmen oder unter 18 Jahre alt sind. Bei Adipositas empfiehlt die Verbraucherzentrale ärztliche oder therapeutische Unterstützung, etwa durch zertifizierte Ernährungsfachkräfte.',
        'Wenn sich Ihre Gedanken ständig um Essen, Kalorien und Gewicht drehen oder Sie sich nach dem Essen schuldig fühlen, ist ein Kaloriendefizit nicht der richtige Weg. Das Bundesinstitut für Öffentliche Gesundheit (BIÖG, früher BZgA) bietet zu Essstörungen Informationen und ein Beratungstelefon an (0221 892031). Auch die Hausarztpraxis ist eine gute erste Anlaufstelle.',
      ],
    },
  ],
  workedExample: {
    title: `Rechenbeispiel: Frau, ${EX_AGE} Jahre, ${EX_CM} cm, ${EX_KG} kg, Bürojob`,
    scenario: `Eine ${EX_AGE}-jährige Frau mit ${EX_CM} cm und ${EX_KG} kg arbeitet im Büro und bewegt sich in der Freizeit wenig (PAL 1,4). Sie möchte ab Januar abnehmen. Wie viel sollte sie essen, und was ist realistisch?`,
    formula: 'Kalorienziel = Grundumsatz (10 × kg + 6,25 × cm − 5 × Alter − 161) × PAL − Defizit',
    steps: [
      {
        label: 'Schritt 1: Grundumsatz',
        calculation: `10 × ${EX_KG} + 6,25 × ${EX_CM} − 5 × ${EX_AGE} − 161 = ${kcal(EX.bmr)}`,
      },
      {
        label: 'Schritt 2: Gesamtumsatz',
        calculation: `${kcal(EX.bmr)} × ${dec1(EX_PAL)} = ${kcal(EX.tdee)}`,
      },
      {
        label: 'Schritt 3: Kalorienziel',
        calculation: `${kcal(EX.tdee)} − ${kcal(EX_DEF)} = ${kcal(EX.lose)} pro Tag`,
        note: `Das Ziel liegt ${kcal(EX.lose - EX.bmr)} über dem Grundumsatz. Ein sanfterer Start wären ${kcal(EX.tdee - DEF_LOW)} (−${DEF_LOW} kcal).`,
      },
      {
        label: 'Schritt 4: Grobe Schätzung pro Woche und Monat',
        calculation: `${kcal(EX_DEF)} × 7 / 7.000 kcal = ${kg2(EX_WEEK)} pro Woche, ${kg1(EX_MONTH)} in 30 Tagen`,
        note: 'Statische Faustregel: In der ersten Woche oft mehr (Wasser), danach eher weniger.',
      },
      {
        label: `Schritt 5: Neu rechnen nach ${EX_LOST} kg`,
        calculation: `Bei ${EX_KG - EX_LOST} kg sinkt der Gesamtumsatz auf ${kcal(EX_LATER.tdee)} (−${kcal(EX_DROP)}). Mit ${kcal(EX.lose)} bleibt nur noch ein Defizit von ${kcal(EX_LATER_DEF)}.`,
        note: 'Hinzu kommt die Anpassung des Stoffwechsels, die die Formel nicht abbildet.',
      },
      {
        label: 'Schritt 6: Einordnung mit dem BMI-Rechner',
        calculation: `BMI bei ${EX_KG} kg: ${bmiTxt(EX_BMI)}, bei ${EX_KG - EX_LOST} kg: ${bmiTxt(EX_BMI_LATER)}. Normalgewicht bei ${EX_CM} cm: ${txt(EX_BMI, 'normalRange')}.`,
      },
    ],
    resultSummary: `Mit rund ${kcal(EX.lose)} pro Tag hat die Frau ein Defizit von ${kcal(EX_DEF)} und bleibt über ihrem Grundumsatz von ${kcal(EX.bmr)}. Rechnerisch sind das anfangs etwa ${kg2(EX_WEEK)} pro Woche. Nach ${EX_LOST} kg schrumpft das Defizit auf ${kcal(EX_LATER_DEF)}. Statt dann noch weniger zu essen, kann sie mehr Bewegung einbauen: ${formatNumber(EXTRA_STEPS, 0)} Schritte mehr am Tag bringen geschätzt ${kcal(STEPS_KCAL)}.`,
  },
  commonMistakes: [
    {
      mistake: 'Die 7.000-kcal-Regel über Monate hochrechnen.',
      correction: `Mit jedem Kilo sinkt der Verbrauch. Im Rechenbeispiel fällt der Gesamtumsatz nach ${EX_LOST} kg um ${kcal(EX_DROP)}. Rechnen Sie nach 3 bis 5 kg neu.`,
    },
    {
      mistake: 'Ein möglichst großes Defizit wählen, um schneller fertig zu sein.',
      correction: 'Große Defizite sind schwer durchzuhalten und führen oft zum Jo-Jo-Effekt. 300 bis 500 kcal pro Tag reichen, oberhalb des Grundumsatzes.',
    },
    {
      mistake: 'Sport doppelt zählen: höhere PAL-Stufe und zusätzlich Sportkalorien.',
      correction: 'Wählen Sie eines von beiden. Sonst ist der berechnete Bedarf zu hoch und das Defizit kleiner als gedacht.',
    },
  ],
  faqs: [
    {
      question: 'Wie viele Kalorien sollte ich zum Abnehmen weniger essen?',
      answer: 'Für die meisten Erwachsenen sind 300 bis 500 kcal pro Tag unter dem Gesamtumsatz ein guter Start. Den Gesamtumsatz schätzen Sie mit dem Kalorienbedarf-Rechner aus Grundumsatz und PAL-Wert.',
    },
    {
      question: 'Wie viel nehme ich mit 500 kcal Defizit pro Woche ab?',
      answer: `Nach der Faustregel „7.000 kcal ≈ 1 kg“ rechnerisch ${kg2(WEEK_500)}. In der ersten Woche oft mehr (Wasser aus den Glykogenspeichern), danach mit der Zeit weniger, weil Ihr Verbrauch mit dem Gewicht sinkt.`,
    },
    {
      question: 'Darf ich weniger essen als meinen Grundumsatz?',
      answer: 'Dauerhaft und ohne Begleitung ist das nicht zu empfehlen. Liegt Ihr Ziel nahe daran, wählen Sie ein kleineres Defizit und bewegen Sie sich mehr. Ein noch niedrigeres Ziel besprechen Sie mit Ihrer Arztpraxis oder einer Ernährungsfachkraft.',
    },
    {
      question: 'Warum nehme ich trotz Kaloriendefizit nicht mehr ab?',
      answer: 'Oft ist der Gesamtumsatz mit dem Gewicht gesunken und das Defizit kleiner geworden. Portionen und Getränke werden leicht unterschätzt, und Wasser überdeckt kurzfristig den Fettverlust. Achten Sie auf den Trend über drei bis vier Wochen und rechnen Sie mit dem aktuellen Gewicht neu.',
    },
    {
      question: 'Welchen PAL-Wert soll ich wählen?',
      answer: 'Bei einem Bürojob mit wenig Bewegung in der Freizeit passt meist PAL 1,4, bei zeitweisem Gehen oder Stehen 1,6, wer überwiegend auf den Beinen ist, 1,8. Im Zweifel die niedrigere Stufe: Ein zu hoher PAL-Wert lässt das Defizit größer aussehen, als es ist.',
    },
    {
      question: 'Wie viel Eiweiß brauche ich beim Abnehmen?',
      answer: `Die DGE empfiehlt Erwachsenen bis unter 65 Jahren ${formatNumber(PROT_PER_KG, 1, 1)} g pro kg Normalgewicht am Tag, ab 65 Jahren 1,0 g. Nahrungsergänzungsmittel sind dafür nicht nötig.`,
    },
  ],
  officialSources: [
    {
      title: 'DGE: Referenzwerte für die Energiezufuhr',
      citation: 'Deutsche Gesellschaft für Ernährung, Richtwerte nach Alter, Geschlecht und PAL 1,4 / 1,6 / 1,8',
      url: 'https://www.dge.de/wissenschaft/referenzwerte/energie/',
    },
    {
      title: 'DGE: Referenzwerte für Protein',
      citation: 'Deutsche Gesellschaft für Ernährung, 0,8 g/kg (19 bis unter 65 Jahre), 1,0 g/kg ab 65 Jahren',
      url: 'https://www.dge.de/wissenschaft/referenzwerte/protein/',
    },
    {
      title: 'Mifflin MD, St Jeor ST et al. (1990)',
      citation: 'A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 51(2): 241–247',
      url: 'https://pubmed.ncbi.nlm.nih.gov/2305711/',
    },
    {
      title: 'Hall KD et al. (2011)',
      citation: 'Quantification of the effect of energy imbalance on bodyweight. The Lancet 378: 826–837',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3880593/',
    },
    {
      title: 'Hall KD (2008)',
      citation: 'What is the required energy deficit per unit weight loss? International Journal of Obesity 32: 573–576',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2376744/',
    },
    {
      title: 'NIDDK / NIH: Body Weight Planner',
      citation: 'National Institute of Diabetes and Digestive and Kidney Diseases',
      url: 'https://www.niddk.nih.gov/bwp',
    },
    {
      title: 'Verbraucherzentrale: Gewicht im Griff',
      citation: 'Wie gelingt gesundes Abnehmen? (Stand: 17. September 2026)',
      url: 'https://www.verbraucherzentrale.de/wissen/lebensmittel/gesund-ernaehren/gewicht-im-griff-wie-gelingt-gesundes-abnehmen-10471',
    },
    {
      title: 'NHS: Calorie counting',
      citation: 'Better Health, Lose weight: Reduce your intake by around 600 calories a day',
      url: 'https://www.nhs.uk/better-health/lose-weight/calorie-counting/',
    },
    {
      title: 'BIÖG: Essstörungen',
      citation: 'Bundesinstitut für Öffentliche Gesundheit (früher BZgA), Informationen und Beratungstelefon',
      url: 'https://essstoerungen.bioeg.de/',
    },
  ],
  relatedArticleSlugs: ['erythrit-statt-zucker-backen', 'gluehwein-promille-berechnen'],
};
