import { PageContentMap } from './types';
import { CalculationResult, CalculatorDefinition } from '@/types/calculator';
import { formatNumber, formatPercent } from '@/lib/formatters';
import {
  calculateAverage,
  calculateGcdLcm,
  calculatePythagoras,
  calculateRuleOfThree,
} from '@/lib/calculators/mathematik';
import { calculateOhmsLaw, calculateStandardDeviation } from '@/lib/calculators/statistik';
import { MATHEMATIK_CALCULATORS } from '../mathematik';
import { EXTRA_DATUM_MATH } from '../extra/datumMath';
import { EXTRA_BUSINESS_STATISTIK } from '../extra/businessStatistik';
import { SCHULMATHE_CALCULATORS } from '../schulmathe';

// ---------------------------------------------------------------------------
// Helpers: every number below is produced by the calculators' own engines at module load.
// ---------------------------------------------------------------------------
function engineOf(list: CalculatorDefinition[], slug: string): (inputs: Record<string, any>) => CalculationResult {
  const calc = list.find((c) => c.slug === slug);
  if (!calc) throw new Error(`page-content/mathe: Rechner ${slug} nicht gefunden`);
  return (inputs) => calc.calculate(inputs);
}
const sec = (r: CalculationResult, id: string) => r.secondary?.find((s) => s.id === id);
const num = (r: CalculationResult, id: string) => Number(sec(r, id)?.value ?? NaN);
const f = (v: number, digits = 2) => formatNumber(v, digits).replace('-', '−');
const minus = (text: string) => text.replace(/-(?=\d)/g, '−');
const table = (head: string[], rows: Array<Array<string | number>>) =>
  [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const bruch = engineOf(MATHEMATIK_CALCULATORS, 'bruchrechner');
const kgvEngine = engineOf(MATHEMATIK_CALCULATORS, 'kgv-rechner');
const kubik = engineOf(EXTRA_DATUM_MATH, 'kubikwurzel-rechner');
const zehner = engineOf(EXTRA_DATUM_MATH, 'zehnerpotenzen-rechner');
const modulo = engineOf(EXTRA_DATUM_MATH, 'modulo-rechner');
const quersumme = engineOf(EXTRA_DATUM_MATH, 'quersumme-rechner');
const teiler = engineOf(EXTRA_DATUM_MATH, 'teiler-vielfache-rechner');
const promille = engineOf(EXTRA_DATUM_MATH, 'promillerechner');
const wuerfel = engineOf(EXTRA_BUSINESS_STATISTIK, 'wahrscheinlichkeit-wuerfel-muenze-rechner');
const perzentil = engineOf(EXTRA_BUSINESS_STATISTIK, 'perzentil-rechner');

const ggt = (a: number, b: number) => calculateGcdLcm({ num1: a, num2: b }).primary.value as number;
const kgv = (a: number, b: number) => kgvEngine({ num1: a, num2: b }).primary.value as number;

// ==================== kgV ====================
const KGV_PAIRS: Array<[number, number]> = [[4, 6], [6, 8], [6, 9], [8, 12], [9, 12], [10, 15], [12, 16], [12, 18], [14, 21], [7, 9]];
const kgvRows = KGV_PAIRS.map(([a, b]) => [`${a} und ${b}`, ggt(a, b), kgv(a, b), a * b]);
const kgv1218 = kgv(12, 18);
const multiples18: number[] = [];
for (let m = 18; multiples18.length < 10; m += 18) {
  multiples18.push(m);
  if (m % 12 === 0) break;
}
const kgv46 = kgv(4, 6);
const kgv4610 = kgv(kgv46, 10);
const kgvBus = kgv(12, 20);
// Hauptnenner: 5/8 + 7/12 und 3/8 + 5/6 + 7/9, Ergebnis jeweils mit dem Bruchrechner geprüft
const hnKgv = kgv(8, 12);
const hnSumme = bruch({ num1: 5, den1: 8, op: '+', num2: 7, den2: 12 });
const HN_DREI: Array<[number, number]> = [[3, 8], [5, 6], [7, 9]];
const hnDreiKgv = kgv(kgv(8, 6), 9);
const hnDreiZaehler = HN_DREI.map(([z, n]) => z * (hnDreiKgv / n));
const hnZwischen = bruch({ num1: 3, den1: 8, op: '+', num2: 5, den2: 6 });
const [hnZwZ, hnZwN] = String(hnZwischen.primary.formattedValue).split(' / ').map(Number);
const hnDreiSumme = bruch({ num1: hnZwZ, den1: hnZwN, op: '+', num2: 7, den2: 9 });
// kgV von drei Zahlen: zwei Durchgänge im Rechner
const KGV_DREI: Array<[number, number, number]> = [[6, 8, 9], [12, 15, 20], [3, 4, 5], [8, 12, 18], [10, 14, 35], [6, 10, 15]];
const kgvDreiRows = KGV_DREI.map(([a, b, c]) => {
  const s1 = kgv(a, b);
  return [`${a}, ${b}, ${c}`, `kgV(${a}, ${b}) = ${s1}`, `kgV(${s1}, ${c}) = ${kgv(s1, c)}`, `**${kgv(s1, c)}**`, f(a * b * c, 0)];
});
const kgv61015 = kgv(kgv(6, 10), 15);
const ggt61015 = ggt(ggt(6, 10), 15);
const kgvKette: number[] = [];
for (let n = 2, acc = 1; n <= 10; n++) {
  acc = kgv(acc, n);
  kgvKette.push(acc);
}
const kgvBis10 = kgvKette[kgvKette.length - 1];

// ==================== ggT ====================
const GGT_FRACTIONS: Array<[number, number]> = [[18, 24], [42, 56], [45, 75], [84, 126], [64, 96], [39, 52]];
const ggtRows = GGT_FRACTIONS.map(([z, n]) => {
  const g = ggt(z, n);
  return [`${z}/${n}`, g, `${z / g}/${n / g}`];
});
const ggt84 = calculateGcdLcm({ num1: 84, num2: 126 });
const ggt3045 = ggt(30, 45);
const ggt304575 = ggt(ggt3045, 75);
const stoffGgt = ggt(90, 150);
const ggt1545 = ggt(15, 45);
// ggT von drei Zahlen: der Rechner hat zwei Felder, also zweimal hintereinander rechnen
const GGT_DREI: Array<[number, number, number]> = [[15, 50, 150], [49, 72, 182], [12, 18, 30], [84, 126, 210], [36, 90, 126]];
const ggtDrei = (a: number, b: number, c: number) => {
  const schritt1 = ggt(a, b);
  return { schritt1, ergebnis: ggt(schritt1, c) };
};
const ggtDreiRows = GGT_DREI.map(([a, b, c]) => {
  const { schritt1, ergebnis } = ggtDrei(a, b, c);
  return [`${a}, ${b}, ${c}`, `ggT(${a}, ${b}) = ${schritt1}`, `ggT(${schritt1}, ${c}) = ${ergebnis}`, `**${ergebnis}**`, `${a / ergebnis}, ${b / ergebnis}, ${c / ergebnis}`];
});
const ggt1550150 = ggtDrei(15, 50, 150);
const ggt4972182 = ggtDrei(49, 72, 182);
const ggt49182 = ggt(49, 182);
const ggt72182 = ggt(72, 182);
const euklidSchritte = (a: number, b: number) => {
  const schritte: string[] = [];
  let x = Math.max(a, b);
  let y = Math.min(a, b);
  while (y !== 0) {
    schritte.push(`${x} = ${Math.floor(x / y)} · ${y} + ${x % y}`);
    [x, y] = [y, x % y];
  }
  return schritte;
};
const euklid7249 = euklidSchritte(72, 49);

// ==================== Dreisatz ====================
const ds = (a1: number, b1: number, a2: number, type: 'direct' | 'indirect') =>
  calculateRuleOfThree({ a1, b1, a2, type }).primary.value as number;
const dsHefte = ds(3, 4.5, 7, 'direct');
const dsSprit = ds(100, 6.4, 350, 'direct');
const dsPumpen = ds(5, 12, 3, 'indirect');
const dsPumpenFalsch = ds(5, 12, 3, 'direct');
const dsPferde = ds(8, 15, 12, 'indirect');
const dsLauf = ds(1200, 15, 2000, 'direct');
const dsProzent = ds(120, 100, 18, 'direct');
const dsMaschinenStufe1 = ds(4, 480, 6, 'direct');
const dsMaschinenStufe2 = ds(6, dsMaschinenStufe1, 5, 'direct');
const taxi = (km: number) => 4 + 2.5 * km;

// ==================== Durchschnitt ====================
const avgNoten = calculateAverage({ numbers: '2; 3; 3; 4; 5' });
const avgGehalt = calculateAverage({ numbers: '2400; 2600; 2800; 3000; 12000' });
const avgGerade = calculateAverage({ numbers: '4; 8; 15; 16; 23; 42' });
const avgBisher = calculateAverage({ numbers: '2; 3; 2; 4' });
const zielSchnitt = 2.5;
const fehlendeNote = zielSchnitt * (num(avgBisher, 'count') + 1) - num(avgBisher, 'sum');
const avgProbe = calculateAverage({ numbers: `2; 3; 2; 4; ${f(fehlendeNote, 1)}` });
const harmonisch = 2 / (1 / 60 + 1 / 40);
const klassenSchnitt = (20 * 2.0 + 30 * 3.0) / 50;
// Gewichten durch Mehrfacheingabe: Klassenarbeiten 3 und 4 zählen doppelt, dazu 1, 2, 2
const avgEinfach = calculateAverage({ numbers: '3; 4; 1; 2; 2' });
const avgDoppelt = calculateAverage({ numbers: '3; 3; 4; 4; 1; 2; 2' });
const ECTS_MODULE: Array<[string, number, number]> = [['Analysis', 1.7, 10], ['Programmierung', 2.3, 5], ['Statistik', 1.3, 5], ['Projektarbeit', 2.7, 15]];
const ectsListe = ECTS_MODULE.flatMap(([, note, ects]) => Array(ects / 5).fill(f(note, 1))).join('; ');
const avgEcts = calculateAverage({ numbers: ectsListe });
const avgEctsOhne = calculateAverage({ numbers: ECTS_MODULE.map(([, note]) => f(note, 1)).join('; ') });
const ectsSumme = ECTS_MODULE.reduce((s, [, , e]) => s + e, 0);
const ectsRows = ECTS_MODULE.map(([modul, note, ects]) => [modul, f(note, 1), ects, ects / 5, f(note * ects, 1)]);
// Typische Fehler
const quotenMittel = calculateAverage({ numbers: '90; 50' });
const quoteGesamt = ((9 + 20) / (10 + 40)) * 100;
const avgTausenderpunkt = calculateAverage({ numbers: '2.400; 2.600; 3.000' });
const avgOhnePunkt = calculateAverage({ numbers: '2400; 2600; 3000' });
const avgMitNull = calculateAverage({ numbers: '1200; 1350; 0; 1280' });
const avgOhneNull = calculateAverage({ numbers: '1200; 1350; 1280' });
// FAQ: Median außerhalb der Liste, Wirkung einer neuen Note
const avgMedianNeu = calculateAverage({ numbers: '2; 2; 3; 4' });
const avgAcht = calculateAverage({ numbers: '2; 3; 2; 3; 2; 3; 2; 3' });
const avgAchtPlus1 = calculateAverage({ numbers: '2; 3; 2; 3; 2; 3; 2; 3; 1' });
const avgVierPlus1 = calculateAverage({ numbers: '2; 3; 2; 3; 1' });

// ==================== Kubikwurzel ====================
const kubikZahlen = Array.from({ length: 12 }, (_, i) => i + 1);
const KUBIK_KRUMM = [2, 3, 5, 10, 20, 50, 100, 200, 500];
const cb = (x: number) => kubik({ val: x }).primary.value as number;
const cb200 = cb(200);
const cbSumme = cb(8 + 27);
// Würfelkante aus Volumen: 1 Liter = 1 dm³, also liefert ³√(Liter) die Kante in dm
const KUBIK_LITER = [1, 10, 50, 100, 300, 500, 1000, 3000, 10000];
const kubikLiterRows = KUBIK_LITER.map((l) => [`${f(l, 0)} l`, `${f(cb(l), 3)} dm`, `${f(cb(l) * 10, 1)} cm`]);
const cbTank = cb(1500);
const cbTankProbe = num(kubik({ val: 1500 }), 'check');
const cbFalle = kubik({ val: 1000 });
const cbMillion = cb(1000000);
const cbKugelR = cb((3 * 1000) / (4 * Math.PI)); // Kugel mit 1 Liter = 1.000 cm³

// ==================== Zehnerpotenzen ====================
const zp = (x: number) => zehner({ numberVal: x }).primary.formattedValue as string;
const lichtjahrKm = 299792.458 * 365.25 * 86400;
const ZEHNER_BEISPIELE: Array<[string, number]> = [
  ['Lichtgeschwindigkeit in m/s', 299792458],
  ['Lichtjahr in km (299.792,458 km/s × 365,25 Tage)', lichtjahrKm],
  ['Mittlere Entfernung Erde–Mond in km', 384400],
  ['0,00045 (z. B. Meter)', 0.00045],
  ['2,5 Mikrometer in Metern', 0.0000025],
];
const zpMin = (x: number) => minus(zp(x));
// 576 ng in andere Masseeinheiten (Faktor = Exponent gegenüber Nanogramm)
const NG_WERT = 576;
const NG_ZEILEN: Array<[string, string, number]> = [
  ['Mikrogramm (µg)', '10⁻³', NG_WERT * 1e-3],
  ['Milligramm (mg)', '10⁻⁶', NG_WERT * 1e-6],
  ['Gramm (g)', '10⁻⁹', NG_WERT * 1e-9],
  ['Kilogramm (kg)', '10⁻¹²', NG_WERT * 1e-12],
];
const ngNorm = zehner({ numberVal: NG_WERT });
// 10⁴⁰ Sekunden in Stunden, Tagen und Jahren (Jahr = 365,25 Tage)
const SEK_GROSS = 1e40;
const sekStunden = SEK_GROSS / 3600;
const sekTage = SEK_GROSS / 86400;
const sekJahre = SEK_GROSS / (365.25 * 86400);
const sekStundenRoh = 1 / 3.6;
const zpDivision = 1.2e8 / 4e3;

// ==================== Modulo ====================
const mod = (a: number, b: number) => modulo({ dividend: a, divisor: b });
const modWoche = mod(100, 7);
const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const modUhr = mod(22 + 15, 24);
const modMin = mod(157, 60);
const modEier = mod(1000, 6);
const modGerade = mod(2027, 2);
const modNeg = mod(-7, 3);
const modKongruent = mod(17, 12);
const modTR = mod(1234, 17);
const modKlein = mod(5, 8);
// Vergleich: Rest mit abgerundetem Quotienten (Rechner, Excel, Python) vs. Rest mit zur Null gekürztem Quotienten (JS, Java, C)
const modTrunc = (a: number, b: number) => a - b * Math.trunc(a / b) + 0;
const MOD_NEG_PAARE: Array<[number, number]> = [[-1, 7], [-10, 4], [-13, 5], [-15, 5], [-2, 24]];
const modNegRows = MOD_NEG_PAARE.map(([a, b]) => [`${f(a, 0)} mod ${b}`, f(mod(a, b).primary.value as number, 0), f(modTrunc(a, b), 0)]);
const modFlugStart = 21 * 60 + 40;
const modFlugDauer = 11 * 60 + 35;
const modFlug = mod(modFlugStart + modFlugDauer, 1440);
const modFlugStd = mod(modFlug.primary.value as number, 60);
const modSchicht = mod(6 - 8, 24);
const modHeiligabend = (new Date(Date.UTC(2026, 11, 24)).getUTCDay() + 6) % 7; // Montag = 0
const modHa2027 = mod(modHeiligabend + 365, 7).primary.value as number;
const modHa2028 = mod(modHa2027 + 366, 7).primary.value as number;
const modKomma = mod(7.5, 2);
const modSj2028 = mod(2028, 4);
const modSj2100 = mod(2100, 400);
const modSj2000 = mod(2000, 400);

// ==================== Promille ====================
const pm = (p: number, base: number) => promille({ promille: p, baseVal: base });
const PROMILLE_STUFEN = [0.1, 0.5, 1, 2.5, 5, 10, 25];
const pmPraemie = (180 / 400000) * 1000;
const pmProbe = pm(pmPraemie, 400000);
const pmFehler = pm(5, 10000);
const pmGefaelle = pm(20, 800);
const PROMILLE_SCHNELL = [1, 2, 3, 5, 8, 13, 20, 35];
const pmSchnellRows = PROMILLE_SCHNELL.map((p) => [
  `${f(p, 0)} ‰`,
  sec(pm(p, 1000), 'inPct')?.formattedValue as string,
  f(pm(p, 1000).primary.value as number),
  f(pm(p, 10000).primary.value as number),
  f(pm(p, 100000).primary.value as number),
]);
const pmEur = (r: CalculationResult | number) => `${formatNumber(typeof r === 'number' ? r : (r.primary.value as number), 2, 2)} €`;
const pm2von10000 = pm(2, 10000);
const pm13 = pm(13, 2500);
const pmGrStWert = 200000;
const pmGrStWohnen = pm(0.31, pmGrStWert);
const pmGrStUnbebaut = pm(0.34, pmGrStWert);
const pmGrStHebesatz = 450;
const pmGrStJahr = (pmGrStWohnen.primary.value as number) * (pmGrStHebesatz / 100);

// ==================== Bruch ====================
const br = (n1: number, d1: number, op: string, n2: number, d2: number) => bruch({ num1: n1, den1: d1, op, num2: n2, den2: d2 });
const brText = (r: CalculationResult) => {
  const mixed = sec(r, 'mixed')?.formattedValue;
  const frac = (r.primary.formattedValue as string).replace(' / ', '/');
  if (frac.endsWith('/1')) return frac.slice(0, -2);
  return mixed && mixed !== frac ? `${frac} = ${mixed}` : frac;
};
const BRUCH_FEHLER: Array<[string, string, CalculationResult]> = [
  ['1/2 + 1/3', '2/5 (Zähler und Nenner einzeln addiert)', br(1, 2, '+', 1, 3)],
  ['3/4 − 1/6', '2/2 = 1', br(3, 4, '-', 1, 6)],
  ['2/3 × 3/4', '6/12 ohne Kürzen stehen gelassen', br(2, 3, '*', 3, 4)],
  ['5/6 ÷ 2/3', '10/18 (den ersten statt den zweiten Bruch umgedreht)', br(5, 6, '/', 2, 3)],
  ['7/8 − 3/4', '4/4', br(7, 8, '-', 3, 4)],
];
const brGemischt = br(7, 3, '+', 7, 4);
const brGanz = br(3, 4, '/', 2, 1);
const brVergleich = br(5, 8, '-', 3, 5);
const brVon = br(3, 5, '*', 40, 1);
// Ergebnis eines Durchgangs als ersten Bruch des nächsten Durchgangs weiterverwenden
const brParts = (r: CalculationResult): [number, number] => {
  const [z, nn] = String(r.primary.formattedValue).split(' / ').map(Number);
  return [z, nn];
};
const brWeiter = (r: CalculationResult, op: string, n2: number, d2: number) => {
  const [z, nn] = brParts(r);
  return br(z, nn, op, n2, d2);
};
const brDez = (r: CalculationResult) => String(sec(r, 'decimal')?.formattedValue);
const BRUCH_BASIS: Array<[number, number]> = [[1, 2], [1, 3], [1, 4], [2, 3], [3, 4]];
const brBasisRows = BRUCH_BASIS.map(([z, nn]) => [
  `**${z}/${nn}**`,
  brText(br(nn, z, '*', 1, 1)),
  brText(br(60, 1, '/', z, nn)),
  brText(br(z, nn, '*', 60, 1)),
  brText(br(z, nn, '/', 2, 1)),
  brText(br(z, nn, '+', 1, 2)),
]);
const BRUCH_NEGATIV: Array<[string, CalculationResult]> = [
  ['−1/2 + 1/3', br(-1, 2, '+', 1, 3)],
  ['1/4 − 2/3', br(1, 4, '-', 2, 3)],
  ['−3/4 − 1/4', br(-3, 4, '-', 1, 4)],
  ['−2/3 × 3/4', br(-2, 3, '*', 3, 4)],
  ['−2/3 × (−3/4)', br(-2, 3, '*', -3, 4)],
  ['−5/4 ÷ 1/2', br(-5, 4, '/', 1, 2)],
];
const brKette1 = br(1, 4, '+', 1, 5);
const brKette2 = brWeiter(brKette1, '+', 1, 2);
const brKette3 = brWeiter(brKette2, '+', 2, 1);
const brPunkt1 = br(2, 3, '*', 3, 4);
const brPunkt2 = brWeiter(brPunkt1, '+', 1, 2);
const brKlammer1 = br(1, 2, '+', 2, 3);
const brKlammer2 = brWeiter(brKlammer1, '*', 3, 4);
const brAchtzig = br(80, 1, '/', 1, 4);
const brAchtzigMinus = brWeiter(brAchtzig, '-', 4, 1);
const brEinDreiviertel = br(7, 4, '/', 2, 1);

// ==================== Quersumme ====================
const qs = (n: number | string) => quersumme({ num: String(n) });
const altQs = (n: number) =>
  String(n)
    .split('')
    .reverse()
    .reduce((acc, d, i) => acc + (i % 2 === 0 ? 1 : -1) * Number(d), 0);
const TEILBARKEIT: Array<[number, string, number, string]> = [
  [2, 'letzte Ziffer gerade (0, 2, 4, 6, 8)', 3578, 'endet auf 8'],
  [3, 'Quersumme durch 3 teilbar', 7452, `Quersumme ${qs(7452).primary.value}`],
  [4, 'letzte zwei Ziffern bilden eine durch 4 teilbare Zahl', 1316, '16 : 4 = 4'],
  [5, 'letzte Ziffer 0 oder 5', 845, 'endet auf 5'],
  [6, 'durch 2 und durch 3 teilbar', 4734, `gerade, Quersumme ${qs(4734).primary.value}`],
  [8, 'letzte drei Ziffern durch 8 teilbar', 25120, '120 : 8 = 15'],
  [9, 'Quersumme durch 9 teilbar', 5373, `Quersumme ${qs(5373).primary.value}`],
  [11, 'alternierende Quersumme durch 11 teilbar', 918082, `alternierend ${f(altQs(918082), 0)}`],
  [25, 'endet auf 00, 25, 50 oder 75', 3475, 'endet auf 75'],
];
for (const [d, , n] of TEILBARKEIT) {
  if (n % d !== 0) throw new Error(`page-content/mathe: Teilbarkeitsbeispiel ${n} nicht durch ${d} teilbar`);
}
const qsIter = (n: number | string) => num(qs(n), 'iter');
const neunerA = qsIter(347);
const neunerB = qsIter(28);
const neunerProdukt = 347 * 28;
const neunerErgebnis = qsIter(neunerProdukt);
const neunerProduktIter = qsIter(neunerA * neunerB);
const neunerDreher = 9761;
const qs2026 = qs(2026);
const qsKomma = qs('-12,75');
const QS_TEST_ZAHLEN = [1353, 4725, 5643, 8877, 2838, 1001, 123456789];
const jaNein = (b: boolean) => (b ? 'ja' : 'nein');
const qsTestRows = QS_TEST_ZAHLEN.map((n) => {
  const r = qs(n);
  const summe = r.primary.value as number;
  const alt = altQs(n);
  const d3 = sec(r, 'div3')?.formattedValue === 'Ja';
  const d9 = summe % 9 === 0;
  const d11 = alt % 11 === 0;
  if (d3 !== (n % 3 === 0) || d9 !== (n % 9 === 0) || d11 !== (n % 11 === 0)) {
    throw new Error(`page-content/mathe: Teilbarkeitsregel passt nicht zu ${n}`);
  }
  return [f(n, 0), summe, num(r, 'iter'), jaNein(d3), jaNein(d9), f(alt, 0), jaNein(d11)];
});
const qs5643 = qs(5643);
const qs9475 = qs(9475);
const rest9475 = 9475 % 9;
const qsStufe = qs(399);
const qsStufeIter = num(qsStufe, 'iter');
if (num(qs9475, 'iter') !== rest9475) throw new Error('page-content/mathe: einstellige Quersumme von 9475 ist nicht der Neunerrest');

// ==================== Teiler ====================
const teilerAnzahl = (n: number) => teiler({ num: n }).primary.value as number;
const TEILER_REICH = [12, 24, 36, 48, 60, 120, 360, 720, 5040];
let maxTeiler = 0;
let maxTeilerZahlen: number[] = [];
for (let n = 1; n < 100; n++) {
  const t = teilerAnzahl(n);
  if (t > maxTeiler) {
    maxTeiler = t;
    maxTeilerZahlen = [n];
  } else if (t === maxTeiler) {
    maxTeilerZahlen.push(n);
  }
}
const teiler60 = teiler({ num: 60 });
const teiler1 = teilerAnzahl(1);
const teilerListe = (n: number) => (sec(teiler({ num: n }), 'list')?.formattedValue ?? '').split(', ').map(Number);
const teilerText = (n: number) => teilerListe(n).map((d) => f(d, 0)).join(', ');
const TEILER_GESUCHT: Array<[number, string]> = [[121, '11²'], [60, '2² · 3 · 5'], [625, '5⁴'], [100, '2² · 5²'], [144, '2⁴ · 3²'], [1000, '2³ · 5³'], [97, '97 (Primzahl)']];
const teilerGesuchtRows = TEILER_GESUCHT.map(([n, pf]) => [f(n, 0), pf, teilerAnzahl(n), teilerText(n)]);
// Teilerreichste Zahlen je Bereich (vorab vollständig bis 100.000 geprüft); die Anzahl liefert der Rechner selbst
const TEILER_REKORD: Array<[number, number[]]> = [[10, [6, 8, 10]], [100, [60, 72, 84, 90, 96]], [1000, [840]], [10000, [7560, 9240]], [100000, [83160, 98280]]];
const teilerRekordRows = TEILER_REKORD.map(([bis, zahlen]) => [`1 bis ${f(bis, 0)}`, zahlen.map((z) => f(z, 0)).join(', '), teilerAnzahl(zahlen[0])]);
const teiler15in60 = teilerListe(60).indexOf(15) + 1;
if (!teilerListe(234).includes(18) || teilerListe(12).includes(24) || teilerListe(12).join() !== '1,2,3,4,6,12') {
  throw new Error('page-content/mathe: Teiler-Beispiele passen nicht mehr zum Rechner');
}
const teilerDrei: number[] = [];
for (let n = 1; n < 100; n++) if (teilerAnzahl(n) === 3) teilerDrei.push(n);

// ==================== Pythagoras ====================
const hyp = (a: number, b: number) => calculatePythagoras({ target: 'c', sideA: a, sideB: b }).primary.value as number;
const kat = (c: number, b: number) => calculatePythagoras({ target: 'a', sideB: b, sideC: c }).primary.value as number;
const leiterHoehe = kat(4, 1);
const tvDiagEinheiten = hyp(16, 9);
const tvDiagCm = 55 * 2.54;
const tvBreite = (tvDiagCm * 16) / tvDiagEinheiten;
const tvHoehe = (tvDiagCm * 9) / tvDiagEinheiten;
const sparren = hyp(4.5, 2.8);
const zollstock = hyp(60, 80);
const schrankDiag = hyp(2.1, 0.6);
const quadratDiag = hyp(10, 10);
const pyFalsch = 3 + 4;
const pyKatheteFalsch = Math.sqrt(4 * 4 + 1 * 1);

// ==================== Perzentil ====================
const PZ_DATA = [10, 25, 40, 55, 70, 85];
const pzInputs = (p: number, data = PZ_DATA) => ({ pRank: p, d1: data[0], d2: data[1], d3: data[2], d4: data[3], d5: data[4], d6: data[5] });
const pzEngine = (p: number, data = PZ_DATA) => perzentil(pzInputs(p, data)).primary.value as number;
const pzExkl = (p: number): number | null => {
  const n = PZ_DATA.length;
  const rank = (p / 100) * (n + 1);
  if (rank < 1 || rank > n) return null;
  const lo = Math.floor(rank);
  if (lo >= n) return PZ_DATA[n - 1];
  return PZ_DATA[lo - 1] + (rank - lo) * (PZ_DATA[lo] - PZ_DATA[lo - 1]);
};
const pzRang = (p: number) => PZ_DATA[Math.ceil((p / 100) * PZ_DATA.length) - 1];
const pzRows = [25, 50, 75, 90].map((p) => {
  const ex = pzExkl(p);
  return [`P${p}`, f(pzEngine(p)), ex === null ? 'nicht definiert (#ZAHL!)' : f(ex), f(pzRang(p))];
});
const pzIqr = pzEngine(75) - pzEngine(25);
const pzAusreisser = pzEngine(90, [10, 25, 40, 55, 70, 185]);
const pzRang70 = PZ_DATA.filter((x) => x < 70).length / (PZ_DATA.length - 1);
const pzExcelRows = [
  ['=QUANTIL.INKL(A1:A6;0,9)', f(pzEngine(90)), 'P = 90'],
  ['=QUARTILE.INKL(A1:A6;1)', f(pzEngine(25)), 'P = 25'],
  ['=MEDIAN(A1:A6)', f(pzEngine(50)), 'P = 50'],
  ['=QUARTILE.INKL(A1:A6;3)', f(pzEngine(75)), 'P = 75'],
  ['=QUANTILSRANG.INKL(A1:A6;70)', f(pzRang70, 3), `P = ${f(pzRang70 * 100, 0)} ergibt ${f(pzEngine(Math.round(pzRang70 * 100)))}`],
];
const pzAnteilBis = (p: number) => (PZ_DATA.filter((x) => x <= pzEngine(p)).length / PZ_DATA.length) * 100;
const PZ_LADE = [0.8, 0.9, 1.1, 1.2, 1.4, 3.9];
const pzLadeP50 = pzEngine(50, PZ_LADE);
const pzLadeP90 = pzEngine(90, PZ_LADE);
const pzLadeMittel = PZ_LADE.reduce((a, b) => a + b, 0) / PZ_LADE.length;
const pzLadeSchneller = PZ_LADE.filter((x) => x < pzLadeMittel).length;
const pzHandPos = 1 + 0.9 * (20 - 1);
const pzHandWert = 74 + (pzHandPos - Math.floor(pzHandPos)) * (80 - 74);

// ==================== Standardabweichung ====================
const SD_INPUT = '12; 15; 18; 11; 19; 14; 16';
const sdRes = calculateStandardDeviation({ values: SD_INPUT });
const sdVals = SD_INPUT.split(';').map((s) => Number(s.trim())).sort((a, b) => a - b);
const sdMean = num(sdRes, 'mean');
const sdS = sdRes.primary.value as number;
const sdVarS = num(sdRes, 'sampleVar');
const sdSigma = num(sdRes, 'popSd');
const sdSumSq = sdVals.reduce((acc, x) => acc + (x - sdMean) ** 2, 0);
const sdRows = sdVals.map((x) => [f(x, 0), f(x - sdMean), f((x - sdMean) ** 2)]);
const sdInnerhalb = sdVals.filter((x) => x >= sdMean - sdS && x <= sdMean + sdS).length;
const sdKonstant = calculateStandardDeviation({ values: '5; 5; 5; 5' }).primary.value as number;
const SD_KLASSEN: Array<[string, string]> = [
  ['Klasse A', '3; 3; 2; 4; 3; 3; 2; 4; 3; 3'],
  ['Klasse B', '1; 5; 2; 4; 1; 5; 3; 3; 2; 4'],
];
const sdKlassen = SD_KLASSEN.map(([name, noten]) => {
  const r = calculateStandardDeviation({ values: noten });
  const werte = noten.split(';').map((s) => Number(s.trim()));
  const verteilung = [1, 2, 3, 4, 5].map((n) => werte.filter((w) => w === n).length).join(' / ');
  return { name, verteilung, mean: num(r, 'mean'), sigma: num(r, 'popSd'), s: r.primary.value as number };
});
const sdKlassenRows = sdKlassen.map((k) => [k.name, k.verteilung, formatNumber(k.mean, 1, 1), f(k.sigma, 2), f(k.s, 2)]);
const sdKlassenFaktor = sdKlassen[1].sigma / sdKlassen[0].sigma;
const sdExcelRows = [
  ['=MITTELWERT(A1:A7)', f(sdMean, 4), 'Mittelwert x̄'],
  ['=STABW.S(A1:A7)', f(sdS, 4), 'Hauptergebnis s'],
  ['=VAR.S(A1:A7)', f(sdVarS, 4), 'Varianz s²'],
  ['=STABW.N(A1:A7)', f(sdSigma, 4), 'σ'],
  ['=VAR.P(A1:A7)', f(sdSigma ** 2, 4), 'σ zum Quadrat'],
];
const sdMitNull = calculateStandardDeviation({ values: `${SD_INPUT}; 0` });
const sdPendel = calculateStandardDeviation({ values: '2,01; 1,98; 2,03; 2,00; 1,97; 2,02; 1,99; 2,04; 2,00; 1,96' });
const sdPendelS = sdPendel.primary.value as number;
const sdPendelFehler = sdPendelS / Math.sqrt(num(sdPendel, 'count'));
const sdPlus10 = calculateStandardDeviation({ values: SD_INPUT.split(';').map((s) => Number(s) + 10).join('; ') });
const sdMal10 = calculateStandardDeviation({ values: SD_INPUT.split(';').map((s) => Number(s) * 10).join('; ') });

// ==================== Würfel & Münze ====================
const augensummen: Array<[number, number]> = [];
for (let s = 2; s <= 12; s++) {
  let count = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === s) count++;
  augensummen.push([s, count]);
}
const wRows = [1, 2, 3, 4, 5, 6, 8, 10].map((n) => {
  const r = wuerfel({ diceCount: n });
  const keine = r.details?.find((d) => d.label.startsWith('Gegenwahrscheinlichkeit'));
  const kopf = r.details?.find((d) => d.label.startsWith('Münzwurf'));
  return [n, r.primary.formattedValue as string, keine?.formattedValue as string, kopf?.formattedValue as string];
});
const pasch = (6 / 36) * 100;
const kniffel = (6 / 6 ** 5) * 100;
let wuerfeFuer90 = 1;
while (1 - (5 / 6) ** wuerfeFuer90 < 0.9) wuerfeFuer90++;
const pVor90 = (1 - (5 / 6) ** (wuerfeFuer90 - 1)) * 100;
const pBei90 = (1 - (5 / 6) ** wuerfeFuer90) * 100;
const p4Wuerfe = wuerfel({ diceCount: 4 }).primary.value as number;
// Genau k Treffer: Binomialformel aus dem Binomialverteilungs-Rechner (gleiche Datei, Slug leitet hierher weiter)
const binom = engineOf(EXTRA_BUSINESS_STATISTIK, 'binomialverteilung-rechner');
const binomDetail = (r: CalculationResult, prefix: string) => r.details?.find((d) => d.label.startsWith(prefix));
const nUeberK = (n: number, k: number) => {
  let res = 1;
  for (let i = 1; i <= k; i++) res = (res * (n - i + 1)) / i;
  return Math.round(res);
};
const muenze6Rows = [0, 1, 2, 3, 4, 5, 6].map((k) => {
  const m = binom({ trials: 6, prob: 50, successes: k });
  const w = binom({ trials: 6, prob: 100 / 6, successes: k });
  return [k, `${nUeberK(6, k)} von 64`, m.primary.formattedValue as string, binomDetail(m, 'Mindestens')?.formattedValue as string, (w.primary.value as number) < 0.1 ? formatPercent(w.primary.value as number, 4) : (w.primary.formattedValue as string)];
});
const muenze6k2 = binom({ trials: 6, prob: 50, successes: 2 });
const muenze6k2Mind = binomDetail(muenze6k2, 'Mindestens')?.formattedValue as string;
const muenze6k2Hoechst = binomDetail(muenze6k2, 'Höchstens')?.formattedValue as string;
const muenze6k3 = binom({ trials: 6, prob: 50, successes: 3 }).primary.formattedValue as string;
// Folgen aus 6 Würfen, in denen irgendwo zweimal Kopf direkt hintereinander steht (Bit 1 = Kopf)
let folgenMitKK = 0;
for (let m = 0; m < 64; m++) if ((m & (m >> 1)) !== 0) folgenMitKK++;
const muenzeHalbRows = [10, 20, 50, 100].map((n) => [n, n / 2, binom({ trials: n, prob: 50, successes: n / 2 }).primary.formattedValue as string]);

// ==================== Ohmsches Gesetz ====================
const OHM_LEISTUNGEN = [100, 500, 1000, 2300, 3680];
const ohmRows = OHM_LEISTUNGEN.map((p) => {
  const i = p / 230;
  const r = calculateOhmsLaw({ target: 'resistance', voltage: 230, current: i });
  return [`${f(p, 0)} W`, `${f(i)} A`, `${f(r.primary.value as number, 1)} Ω`, `${f(num(r, 'power'), 0)} W`];
});
const ledRot = calculateOhmsLaw({ target: 'resistance', voltage: 5 - 2, current: 0.02 });
const ledWeiss = calculateOhmsLaw({ target: 'resistance', voltage: 12 - 3, current: 0.02 });
const ledWeiss470 = calculateOhmsLaw({ target: 'current', voltage: 12 - 3, resistance: 470 });
const sicherung = calculateOhmsLaw({ target: 'resistance', voltage: 230, current: 16 });
const halbeSpannung = calculateOhmsLaw({ target: 'current', voltage: 115, resistance: 46 });
const volleSpannung = calculateOhmsLaw({ target: 'current', voltage: 230, resistance: 46 });

// ==================== Prozentrechner ====================
const prozent = engineOf(MATHEMATIK_CALCULATORS, 'prozentrechner');
const pVon = (p: number, g: number) => prozent({ calculationMode: 'partOf', percent: p, base: g }).primary.value as number;
const PROZENT_BRUECHE: Array<[number, string, string]> = [
  [1, '1 %', '1/100'], [5, '5 %', '1/20'], [10, '10 %', '1/10'], [12.5, '12,5 %', '1/8'], [20, '20 %', '1/5'],
  [25, '25 %', '1/4'], [100 / 3, '33⅓ %', '1/3'], [50, '50 %', '1/2'], [75, '75 %', '3/4'],
];
const prozentRows = PROZENT_BRUECHE.map(([p, label, bruch]) => [label, bruch, `${f(pVon(p, 240))} €`]);
const p175 = pVon(17.5, 240);
const p175Teile = [pVon(10, 240), pVon(5, 240), pVon(2.5, 240)];
const rabatt1 = prozent({ calculationMode: 'decrease', percent: 20, base: 100 }).primary.value as number;
const rabatt2 = prozent({ calculationMode: 'decrease', percent: 10, base: rabatt1 }).primary.value as number;
const rabattGesamt = prozent({ calculationMode: 'shareOf', part: 100 - rabatt2, base: 100 }).primary.value as number;

// ==================== Dreieck ====================
const dreieck = engineOf(MATHEMATIK_CALCULATORS, 'dreieckrechner');
const gleichseitig = (a: number) => dreieck({ given: 'threeSides', sideA: a, sideB: a, sideC: a, unit: 'cm' });
const dreieckRows = [1, 2, 5, 10, 20].map((a) => {
  const r = gleichseitig(a);
  return [`${f(a, 0)} cm`, `${f(num(r, 'ha'))} cm`, `${f(r.primary.value as number)} cm²`, `${f(num(r, 'inradius'))} cm`, `${f(num(r, 'circumradius'))} cm`];
});
const gs6 = gleichseitig(6);
const gsVerhaeltnis = num(gleichseitig(10), 'circumradius') / num(gleichseitig(10), 'inradius');

// ==================== Quadratwurzel ====================
const wurzel = engineOf(MATHEMATIK_CALCULATORS, 'quadratwurzel-rechner');
const sqrtOf = (x: number) => wurzel({ value: x, degree: 2 });
const wurzelRows = Array.from({ length: 20 }, (_, i) => i + 1).map((x) => {
  const r = sqrtOf(x);
  const simplified = sec(r, 'simplified')?.formattedValue;
  const exact = Number.isInteger(r.primary.value as number);
  return [String(x), exact ? f(r.primary.value as number, 0) : `≈ ${f(r.primary.value as number, 4)}`, simplified ? `√${x} = ${simplified}` : exact ? 'Quadratzahl' : '–'];
});
const w9 = sqrtOf(9).primary.value as number;
const w16 = sqrtOf(16).primary.value as number;
const w25 = sqrtOf(25).primary.value as number;
const w2mal8 = sqrtOf(2 * 8).primary.value as number;

// ==================== pq-Formel ====================
const pqEngine = engineOf(SCHULMATHE_CALCULATORS, 'pq-formel-rechner');
const pqRun = (p: number, q: number) => pqEngine({ mode: 'pq', p, q });
const pqText = (r: CalculationResult) => minus(String(r.primary.formattedValue).replace(/\s{2,}/g, ', '));
const pqQ0 = pqRun(4, 0);
const pqP0 = pqRun(0, -9);
const pqP0neg = pqRun(0, 9);
const pqRichtig = pqRun(-6, 5);
const pqFalsch = pqRun(6, 5);
const pqScheitel = pqRun(-2, -8);

// ==================== Dezimalzahl in Bruch ====================
const dezBruch = engineOf(EXTRA_DATUM_MATH, 'dezimal-in-bruch-rechner');
const alsBruch = (d: string) => dezBruch({ direction: 'dec2frac', decimalVal: d });
const DEZ_WERTE = ['0,1', '0,125', '0,2', '0,25', '0,375', '0,4', '0,5', '0,625', '0,75', '0,8', '0,875', '0,(3)', '0,(6)', '0,1(6)', '0,8(3)', '0,(1)'];
const dezRows = DEZ_WERTE.map((d) => {
  const r = alsBruch(d);
  return [d, String(r.primary.formattedValue), String(sec(r, 'pct')?.formattedValue ?? '')];
});
const dez35 = alsBruch('0,35');
const dez125 = alsBruch('0,125');
const dez0375 = alsBruch('0,0375');

export const MATHE_PAGE_CONTENT: PageContentMap = {
  'kgv-rechner': {
    sections: [
      {
        title: 'kgV-Tabelle für häufige Nennerpaare',
        content: `Diese Nennerpaare tauchen beim Gleichnamigmachen von Brüchen besonders oft auf:\n\n${table(['Zahlen', 'ggT', 'kgV', 'Produkt a · b'], kgvRows)}\n\nNur bei teilerfremden Zahlen wie 7 und 9 ist das Produkt schon das kgV. Sonst ist das Produkt genau um den Faktor ggT zu groß und als Hauptnenner unnötig unhandlich.`,
      },
      {
        title: 'kgV ohne Rechner: die Vielfachenliste der größeren Zahl',
        content: `Für kleine Zahlen ist dieser Weg in Klassenarbeiten am schnellsten, hier für 12 und 18:\n\n- Schreiben Sie die Vielfachen der **größeren** Zahl auf: ${multiples18.join(', ')} …\n- Prüfen Sie jedes Vielfache, ob es durch die kleinere Zahl teilbar ist. 18 : 12 geht nicht auf, ${kgv1218} : 12 = ${kgv1218 / 12}.\n- Das erste passende Vielfache ist das kgV: **${kgv1218}**.\n\nEin häufiger Fehler ist das Verwechseln mit dem ggT. Merkhilfe: Das kgV ist nie kleiner als die größere Zahl, der ggT nie größer als die kleinere.`,
      },
      {
        title: 'Hauptnenner finden: 5/8 + 7/12 Schritt für Schritt',
        content: `Beim Addieren und Subtrahieren ungleichnamiger Brüche ist das kgV der Nenner der kleinstmögliche Hauptnenner. So gehen Sie vor:\n\n- **kgV der Nenner bestimmen:** Im Rechner 8 und 12 eingeben, Ergebnis ${hnKgv}.\n- **Erweiterungsfaktoren ablesen:** ${hnKgv} : 8 = ${hnKgv / 8} und ${hnKgv} : 12 = ${hnKgv / 12}.\n- **Jeden Zähler mit seinem Faktor erweitern:** 5/8 = ${5 * (hnKgv / 8)}/${hnKgv} und 7/12 = ${7 * (hnKgv / 12)}/${hnKgv}.\n- **Zähler addieren, Nenner behalten:** ${5 * (hnKgv / 8) + 7 * (hnKgv / 12)}/${hnKgv}. Der Bruchrechner bestätigt ${String(hnSumme.primary.formattedValue).replace(' / ', '/')} als vollständig gekürztes Ergebnis, als gemischte Zahl ${sec(hnSumme, 'mixed')?.formattedValue}.\n\nWer stattdessen einfach 8 · 12 = 96 als Nenner nimmt, rechnet ${5 * 12}/96 + ${7 * 8}/96 = ${5 * 12 + 7 * 8}/96 und muss am Ende noch durch ${ggt(5 * 12 + 7 * 8, 96)} kürzen. Bei drei Brüchen wie 3/8 + 5/6 + 7/9 bestimmen Sie das kgV in zwei Durchgängen: kgV(8, 6) = ${kgv(8, 6)}, danach kgV(${kgv(8, 6)}, 9) = ${hnDreiKgv}. Aus der Aufgabe wird ${hnDreiZaehler.map((z) => `${z}/${hnDreiKgv}`).join(' + ')} = ${String(hnDreiSumme.primary.formattedValue).replace(' / ', '/')}.`,
      },
      {
        title: 'kgV von drei Zahlen: Tabelle mit beiden Rechenschritten',
        content: `Der Rechner nimmt zwei Zahlen auf. Für eine dritte Zahl geben Sie im zweiten Durchgang das erste Ergebnis zusammen mit der dritten Zahl ein. Welches Paar Sie zuerst nehmen, ändert am Ergebnis nichts.\n\n${table(['Zahlen', '1. Durchgang', '2. Durchgang', 'kgV', 'Produkt a · b · c'], kgvDreiRows)}\n\nIst die dritte Zahl schon ein Teiler des Zwischenergebnisses, bleibt dieses einfach stehen: Bei 12, 15 und 20 liefert der erste Durchgang ${kgv(12, 15)}, und ${kgv(12, 15)} ist bereits durch 20 teilbar. Nur bei 3, 4 und 5, die paarweise teilerfremd sind, stimmt das kgV mit dem Produkt aller drei Zahlen überein.`,
      },
    ],
    faqs: [
      {
        question: 'Wie berechnet man das kgV von drei Zahlen?',
        answer: `Schrittweise: Erst das kgV der ersten beiden Zahlen bilden, dann davon und der dritten Zahl. Für 4, 6 und 10 gilt kgV(4, 6) = ${kgv46} und kgV(${kgv46}, 10) = ${kgv4610}. Probe: ${kgv4610} : 4 = ${kgv4610 / 4}, ${kgv4610} : 6 = ${kgv4610 / 6} und ${kgv4610} : 10 = ${kgv4610 / 10}.`,
      },
      {
        question: 'Was ist das kgV, wenn eine Zahl ein Vielfaches der anderen ist?',
        answer: `Dann ist die größere Zahl selbst das kgV. Für 6 und 18 ergibt der Rechner ${kgv(6, 18)}, denn 18 ist bereits durch 6 teilbar.`,
      },
      {
        question: 'Wann fahren zwei Busse mit unterschiedlichem Takt wieder gleichzeitig ab?',
        answer: `Nach dem kgV der beiden Taktzeiten. Fährt Linie A alle 12 Minuten und Linie B alle 20 Minuten, starten beide nach kgV(12, 20) = ${kgvBus} Minuten wieder zur selben Zeit, bei gemeinsamem Start um 8:00 Uhr also um 9:00 Uhr.`,
      },
      {
        question: 'Gilt die Formel kgV = a · b : ggT auch für drei Zahlen?',
        answer: `Nein, sie funktioniert nur für zwei Zahlen. Für 6, 10 und 15 ist der ggT aller drei Zahlen ${ggt61015}; die Formel ergäbe also 6 · 10 · 15 : ${ggt61015} = ${f((6 * 10 * 15) / ggt61015, 0)}. Das tatsächliche kgV ist ${kgv61015}, denn ${kgv61015} : 6 = ${kgv61015 / 6}, ${kgv61015} : 10 = ${kgv61015 / 10} und ${kgv61015} : 15 = ${kgv61015 / 15}. Rechnen Sie bei drei oder mehr Zahlen deshalb paarweise nacheinander oder über die Primfaktoren.`,
      },
      {
        question: 'Welche kleinste Zahl ist durch alle Zahlen von 1 bis 10 teilbar?',
        answer: `${f(kgvBis10, 0)}. Sie entsteht, wenn Sie das kgV fortlaufend bilden: 2 mit 3, das Ergebnis mit 4 und so weiter bis 10. Nach den Schritten mit 2, 3, 4 bis 10 lauten die Zwischenergebnisse ${kgvKette.map((k) => f(k, 0)).join(', ')}. Bei 6 und bei 10 ändert sich der Wert nicht, weil beide Zahlen schon im vorherigen Zwischenergebnis enthalten sind. In Primfaktoren: ${f(kgvBis10, 0)} = 2³ · 3² · 5 · 7.`,
      },
    ],
  },

  'ggt-rechner': {
    sections: [
      {
        title: 'Brüche mit dem ggT in einem Schritt kürzen',
        content: `Wer Zähler und Nenner durch ihren ggT teilt, erhält sofort den vollständig gekürzten Bruch:\n\n${table(['Bruch', 'ggT', 'vollständig gekürzt'], ggtRows)}\n\nBei 64/96 müsste man fünfmal hintereinander durch 2 kürzen. Mit dem ggT ${ggt(64, 96)} reicht ein einziger Schritt.`,
      },
      {
        title: 'Rechenweg über Primfaktoren am Beispiel 84 und 126',
        content: `- Zerlegen: 84 = 2 · 2 · 3 · 7 und 126 = 2 · 3 · 3 · 7.\n- Gemeinsame Faktoren markieren, jeden nur so oft, wie er in **beiden** Zahlen vorkommt: 2, 3 und 7.\n- Multiplizieren: 2 · 3 · 7 = **${ggt84.primary.value}**.\n\nProbe: 84 : ${ggt84.primary.value} = ${sec(ggt84, 'divA')?.value} und 126 : ${ggt84.primary.value} = ${sec(ggt84, 'divB')?.value}. Weil ${sec(ggt84, 'divA')?.value} und ${sec(ggt84, 'divB')?.value} keinen gemeinsamen Teiler mehr haben, war es tatsächlich der größte. Bleibt nach der Division noch ein gemeinsamer Teiler übrig, wurde ein Faktor übersehen.`,
      },
      {
        title: 'ggT von drei Zahlen: 15, 50, 150 und 49, 72, 182',
        content: `Der Rechner hat zwei Eingabefelder. Für drei Zahlen rechnen Sie in zwei Durchgängen: erst den ggT der ersten beiden Zahlen, dann geben Sie dieses Ergebnis zusammen mit der dritten Zahl ein. Die Reihenfolge spielt keine Rolle, und sobald ein Zwischenergebnis 1 ist, steht das Endergebnis fest.\n\n${table(['Zahlen', '1. Durchgang', '2. Durchgang', 'ggT', 'Zahlen geteilt durch den ggT'], ggtDreiRows)}\n\n**ggT von 15, 50 und 150 = ${ggt1550150.ergebnis}.** Über Primfaktoren: 15 = 3 · 5, 50 = 2 · 5 · 5, 150 = 2 · 3 · 5 · 5. Nur die 5 steckt in allen drei Zahlen; weil die 15 sie bloß einmal enthält, zählt sie auch nur einmal. Die 3 fehlt in der 50, die 2 fehlt in der 15.\n\n**ggT von 49, 72 und 182 = ${ggt4972182.ergebnis}.** Die drei Zahlen sind zusammen teilerfremd, obwohl je zwei von ihnen durchaus gemeinsame Teiler haben: ggT(49, 182) = ${ggt49182} und ggT(72, 182) = ${ggt72182}. Die Zerlegung zeigt den Grund: 49 = 7 · 7, 72 = 2 · 2 · 2 · 3 · 3, 182 = 2 · 7 · 13. Die 7 fehlt in der 72, die 2 fehlt in der 49. Mit dem euklidischen Algorithmus für 72 und 49:\n\n${euklid7249.map((s) => `- ${s}`).join('\n')}\n\nDer letzte Rest ungleich null ist ${ggt4972182.schritt1}, damit ist schon nach dem ersten Durchgang klar, dass auch der ggT aller drei Zahlen ${ggt4972182.ergebnis} ist.`,
      },
    ],
    faqs: [
      {
        question: 'Wie bestimmt man den ggT von drei Zahlen?',
        answer: `Man rechnet paarweise weiter: ggT(30, 45) = ${ggt3045}, danach ggT(${ggt3045}, 75) = ${ggt304575}. Der ggT von 30, 45 und 75 ist also ${ggt304575}.`,
      },
      {
        question: 'In welche größten Quadrate lässt sich ein Rechteck ohne Rest aufteilen?',
        answer: `Die Seitenlänge ist der ggT der beiden Rechteckseiten. Ein Stoffstück von 90 cm × 150 cm lässt sich in Quadrate mit ${stoffGgt} cm Kantenlänge zerschneiden, das ergibt ${90 / stoffGgt} × ${150 / stoffGgt} = ${(90 / stoffGgt) * (150 / stoffGgt)} Stück ohne Verschnitt.`,
      },
      {
        question: 'Kann der ggT größer sein als die kleinere der beiden Zahlen?',
        answer: `Nein. Höchstens ist er gleich der kleineren Zahl, nämlich dann, wenn sie die größere teilt: ggT(15, 45) = ${ggt1545}.`,
      },
      {
        question: 'Was ist der ggT von 15, 50 und 150?',
        answer: `${ggt1550150.ergebnis}. Im Rechner zuerst 15 und 50 eingeben (Ergebnis ${ggt1550150.schritt1}), danach ${ggt1550150.schritt1} und 150 (Ergebnis ${ggt1550150.ergebnis}). Probe: 15 : ${ggt1550150.ergebnis} = ${15 / ggt1550150.ergebnis}, 50 : ${ggt1550150.ergebnis} = ${50 / ggt1550150.ergebnis} und 150 : ${ggt1550150.ergebnis} = ${150 / ggt1550150.ergebnis}, und diese drei Quotienten haben außer 1 keinen gemeinsamen Teiler mehr.`,
      },
      {
        question: 'Können drei Zahlen den ggT 1 haben, obwohl zwei von ihnen einen gemeinsamen Teiler haben?',
        answer: `Ja. 49, 72 und 182 sind ein Beispiel: 49 und 182 teilen sich die ${ggt49182}, 72 und 182 die ${ggt72182}, aber keine Primzahl steckt in allen dreien. Der ggT von 49, 72 und 182 ist deshalb ${ggt4972182.ergebnis}. „Teilerfremd“ für drei Zahlen heißt also nicht automatisch „paarweise teilerfremd“.`,
      },
    ],
  },

  dreisatzrechner: {
    sections: [
      {
        title: 'Typische Dreisatzaufgaben mit Lösung',
        content: `${table(['Aufgabe', 'Zuordnung', 'Rechnung', 'Ergebnis'], [
          ['3 Hefte kosten 4,50 €. Was kosten 7 Hefte?', 'proportional', '4,50 € : 3 · 7', `${formatNumber(dsHefte, 2, 2)} €`],
          ['6,4 l Benzin auf 100 km. Wie viel auf 350 km?', 'proportional', '6,4 l : 100 · 350', `${f(dsSprit, 1)} l`],
          ['5 Pumpen leeren ein Becken in 12 h. Wie lange brauchen 3 Pumpen?', 'antiproportional', '5 · 12 h : 3', `${f(dsPumpen, 0)} h`],
          ['Futter reicht 8 Pferden 15 Tage. Wie lange reicht es 12 Pferden?', 'antiproportional', '8 · 15 : 12', `${f(dsPferde, 0)} Tage`],
          ['1.200 m in 15 Minuten. Wie lange für 2.000 m im selben Tempo?', 'proportional', '15 min : 1.200 · 2.000', `${f(dsLauf, 0)} min`],
        ])}`,
      },
      {
        title: 'Fehler erkennen, bevor man rechnet',
        content: `- **Einheiten angleichen:** Steht eine Zeit in Minuten und die andere in Stunden, zuerst umrechnen.\n- **Plausibilität prüfen:** Weniger Pumpen brauchen länger. Wer die Pumpenaufgabe proportional rechnet, erhält ${f(dsPumpenFalsch, 1)} h, also weniger Zeit mit weniger Pumpen. Das kann nicht stimmen.\n- **Grundgebühren beachten:** Kostet ein Taxi 4 € Grundgebühr plus 2,50 € je km, zahlt man für 10 km ${f(taxi(10))} €, für 20 km aber ${f(taxi(20))} € und nicht ${f(taxi(10) * 2)} €. Bei einem festen Sockelbetrag ist die Zuordnung nicht proportional, der Dreisatz liefert dann falsche Werte.`,
      },
    ],
    faqs: [
      {
        question: 'Wie löst man Prozentaufgaben mit dem Dreisatz?',
        answer: `Setzen Sie den Grundwert gleich 100 %. Beispiel: 120 € entsprechen 100 %, wie viel Prozent sind 18 €? Im Rechner A = 120, B = 100, neue Größe A = 18, proportional. Ergebnis: ${f(dsProzent)} %.`,
      },
      {
        question: 'Was ist ein zusammengesetzter (doppelter) Dreisatz?',
        answer: `Eine Aufgabe mit zwei veränderten Größen, die man nacheinander in zwei Dreisätzen löst. 4 Maschinen fertigen in 6 Stunden 480 Teile. Wie viele schaffen 6 Maschinen in 5 Stunden? Schritt 1 (Maschinen): 480 : 4 · 6 = ${f(dsMaschinenStufe1, 0)} Teile in 6 h. Schritt 2 (Zeit): ${f(dsMaschinenStufe1, 0)} : 6 · 5 = ${f(dsMaschinenStufe2, 0)} Teile.`,
      },
    ],
    workedExamples: [
      {
        title: 'Beispiel antiproportional: 5 Pumpen brauchen 12 Stunden, wie lange brauchen 3?',
        description: `Das Produkt 5 · 12 = 60 Pumpenstunden bleibt gleich. 60 : 3 = ${f(dsPumpen, 0)} Stunden.`,
        inputs: { a1: 5, b1: 12, a2: 3, type: 'indirect' },
        resultSummary: `${f(dsPumpen)} Stunden`,
      },
    ],
  },

  durchschnittsrechner: {
    sections: [
      {
        title: 'Mittelwert und Median an drei Zahlenreihen',
        content: `${table(['Zahlenreihe', 'Mittelwert', 'Median', 'Spannweite'], [
          ['Noten einer Arbeit: 2; 3; 3; 4; 5', avgNoten.primary.formattedValue as string, f(num(avgNoten, 'median')), f(num(avgNoten, 'span'))],
          ['Monatsgehälter in €: 2.400; 2.600; 2.800; 3.000; 12.000', `${f(avgGehalt.primary.value as number, 0)} €`, `${f(num(avgGehalt, 'median'), 0)} €`, `${f(num(avgGehalt, 'span'), 0)} €`],
          ['Sechs Messwerte: 4; 8; 15; 16; 23; 42', avgGerade.primary.formattedValue as string, f(num(avgGerade, 'median')), f(num(avgGerade, 'span'))],
        ])}\n\nIm Gehaltsbeispiel hebt ein einziges hohes Gehalt den Durchschnitt auf ${f(avgGehalt.primary.value as number, 0)} €, obwohl vier von fünf Personen höchstens 3.000 € verdienen. Bei einer geraden Anzahl von Werten ist der Median der Mittelwert der beiden mittleren Werte, hier von 15 und 16.`,
      },
      {
        title: 'Welche Note brauche ich noch? Den Zielschnitt rückwärts rechnen',
        content: `Bisher stehen die Noten 2, 3, 2 und 4 fest (Summe ${f(num(avgBisher, 'sum'))}). Nach der fünften Arbeit soll der Schnitt ${f(zielSchnitt, 1)} betragen:\n\n- Benötigte Gesamtsumme: ${f(zielSchnitt, 1)} · 5 = ${f(zielSchnitt * 5, 1)}\n- Fehlende Note: ${f(zielSchnitt * 5, 1)} − ${f(num(avgBisher, 'sum'))} = **${f(fehlendeNote, 1)}**\n- Probe im Rechner mit 2; 3; 2; 4; ${f(fehlendeNote, 1)} ergibt ${avgProbe.primary.formattedValue}.\n\nKommt bei dieser Rechnung ein Wert besser als 1 heraus, ist der Zielschnitt mit einer Arbeit nicht mehr erreichbar.`,
      },
      {
        title: 'Gewichteter Durchschnitt: doppelt zählende Noten mehrfach eingeben',
        content: `Der Rechner kennt keine Gewichte, ganzzahlige Gewichte lassen sich aber nachbilden: Eine Note, die doppelt zählt, geben Sie zweimal ein. Angenommen, Ihre Schule wertet Klassenarbeiten doppelt, und Sie haben die Arbeitsnoten 3 und 4 sowie die mündlichen Noten 1, 2 und 2:\n\n- Ungewichtet (3; 4; 1; 2; 2): **${avgEinfach.primary.formattedValue}**\n- Klassenarbeiten doppelt (3; 3; 4; 4; 1; 2; 2): **${avgDoppelt.primary.formattedValue}**\n\nDasselbe klappt mit ECTS-Punkten, wenn alle Werte Vielfache derselben Zahl sind. Bei Modulen mit 5, 10 und 15 ECTS steht jede Eingabe für 5 Punkte:\n\n${table(['Modul', 'Note', 'ECTS', 'Eingaben im Rechner', 'Note · ECTS'], ectsRows)}\n\nSumme der Produkte: ${f(ECTS_MODULE.reduce((s, [, note, ects]) => s + note * ects, 0), 1)} bei ${ectsSumme} ECTS. Der Rechner liefert für die Eingabe „${ectsListe}“ denselben gewichteten Schnitt von **${avgEcts.primary.formattedValue}**. Ohne Gewichtung käme ${avgEctsOhne.primary.formattedValue} heraus, weil die schwächere Projektarbeit mit 15 ECTS dann nicht stärker zählen würde als ein Modul mit 5 ECTS. Für krumme Gewichte wie 6 oder 8 ECTS ist der Notendurchschnitt-Rechner bequemer.`,
      },
      {
        title: 'Typische Eingabefehler, die den Durchschnitt verfälschen',
        content: `- **Punkt oder Komma:** Punkte in Dreiergruppen wie in „2.400; 2.600; 3.000“ liest der Rechner als Tausendertrennzeichen, der Durchschnitt ist ${avgTausenderpunkt.primary.formattedValue} (genau wie bei „2400; 2600; 3000“: ${avgOhnePunkt.primary.formattedValue}). Ein Punkt mit anderer Stellenzahl wie in „2.5“ gilt dagegen als Dezimalpunkt. Schreiben Sie Kommazahlen am besten mit Komma („2,5“), dann ist die Eingabe eindeutig.\n- **Prozentwerte direkt mitteln:** Wer am Montag 9 von 10 Kunden erreicht (90 %) und am Dienstag 20 von 40 (50 %), bekommt aus 90 und 50 einen Schnitt von ${quotenMittel.primary.formattedValue} %. Erreicht wurden aber 29 von 50 Kunden, also ${f(quoteGesamt, 0)} %. Quoten mit unterschiedlicher Grundmenge mitteln Sie über die Summen, nicht über die Prozentzahlen.\n- **Fehlende Werte als 0 eintragen:** Fehlt für einen Monat nur die Zahl, gehört keine 0 in die Liste. Mit 1200; 1350; 0; 1280 sinkt der Monatsumsatz im Schnitt auf ${avgMitNull.primary.formattedValue}, ohne den leeren Monat sind es ${avgOhneNull.primary.formattedValue}. Die 0 ist nur richtig, wenn in diesem Monat tatsächlich nichts eingenommen wurde.`,
      },
    ],
    faqs: [
      {
        question: 'Ist der Durchschnitt immer das arithmetische Mittel?',
        answer: `Im Alltag ja, bei Geschwindigkeiten aber nicht. Fahren Sie hin mit 60 km/h und dieselbe Strecke zurück mit 40 km/h, beträgt die Durchschnittsgeschwindigkeit ${f(harmonisch, 0)} km/h und nicht 50 km/h, weil Sie länger mit dem langsameren Tempo unterwegs sind (harmonisches Mittel).`,
      },
      {
        question: 'Wie berechnet man den Gesamtdurchschnitt aus zwei Klassendurchschnitten?',
        answer: `Jeden Schnitt mit der Schülerzahl gewichten. Klasse A hat 20 Schüler mit Schnitt 2,0, Klasse B 30 Schüler mit Schnitt 3,0: (20 · 2,0 + 30 · 3,0) : 50 = ${f(klassenSchnitt, 1)}. Der einfache Mittelwert 2,5 wäre falsch, weil Klasse B mehr Schüler hat.`,
      },
      {
        question: 'Kann der Median eine Zahl sein, die in der Liste gar nicht vorkommt?',
        answer: `Ja, bei einer geraden Anzahl von Werten. Für die Noten 2; 2; 3; 4 stehen 2 und 3 in der Mitte, der Median ist deshalb ${sec(avgMedianNeu, 'median')?.formattedValue}, eine Note, die niemand geschrieben hat. Der Durchschnitt liegt bei ${avgMedianNeu.primary.formattedValue}. Bei einer ungeraden Anzahl ist der Median dagegen immer einer der eingegebenen Werte.`,
      },
      {
        question: 'Wie stark verändert eine einzige neue Note den Durchschnitt?',
        answer: `Umso weniger, je mehr Noten bereits feststehen. Zwei Schüler haben jeweils einen Schnitt von ${avgAcht.primary.formattedValue}, der eine aus den vier Noten 2; 3; 2; 3, der andere aus acht Noten. Kommt eine 1 hinzu, verbessert sich der erste auf ${avgVierPlus1.primary.formattedValue}, der zweite nur auf ${avgAchtPlus1.primary.formattedValue}. Als Formel: neuer Schnitt = alter Schnitt + (neue Note − alter Schnitt) : (bisherige Anzahl + 1), hier ${avgAcht.primary.formattedValue} + (1 − ${avgAcht.primary.formattedValue}) : 9 ≈ ${f((avgAcht.primary.value as number) + (1 - (avgAcht.primary.value as number)) / (num(avgAcht, 'count') + 1))}.`,
      },
    ],
  },

  'kubikwurzel-rechner': {
    sections: [
      {
        title: 'Kubikzahlen von 1 bis 12 und Kubikwurzeln krummer Zahlen',
        content: `Die Kubikzahlen sollte man für Klassenarbeiten auswendig kennen, denn ihre Kubikwurzeln gehen glatt auf:\n\n${table(['n', 'n³'], kubikZahlen.map((n) => [n, f(n ** 3, 0)]))}\n\nAlle anderen Zahlen haben eine Kubikwurzel mit unendlich vielen Nachkommastellen:\n\n${table(['x', '³√x (gerundet)'], KUBIK_KRUMM.map((x) => [f(x, 0), f(cb(x), 4)]))}`,
      },
      {
        title: 'Kubikwurzeln schätzen und typische Fehler',
        content: `Für ³√200 suchen Sie die benachbarten Kubikzahlen: 5³ = 125 und 6³ = 216. Das Ergebnis liegt also zwischen 5 und 6, deutlich näher an 6; der Rechner liefert ${f(cb200, 3)}. Ein würfelförmiger Behälter mit 200 Litern (200 dm³) hat damit eine Innenkante von rund ${f(cb200 * 10, 1)} cm.\n\n- Die Kubikwurzel einer Summe ist nicht die Summe der Kubikwurzeln: ³√(8 + 27) = ${f(cbSumme, 3)}, aber ³√8 + ³√27 = 5.\n- Die dritte Wurzel ist nicht ein Drittel der Zahl: ³√27 = 3, 27 : 3 dagegen 9.`,
      },
      {
        title: 'Würfelkante aus dem Volumen: Liter, dm³ und die cm³-Falle',
        content: `Weil 1 Liter genau 1 dm³ ist, liefert die Kubikwurzel aus der Literzahl direkt die Kantenlänge in Dezimetern; mal 10 ergibt Zentimeter:\n\n${table(['Volumen', 'Kante in dm', 'Kante in cm'], kubikLiterRows)}\n\n**Schritt für Schritt: würfelförmiger Behälter für 1.500 Liter**\n\n1. Liter in dm³ übertragen: 1.500 l = 1.500 dm³.\n2. Kubikwurzel ziehen: ³√1.500 = ${f(cbTank, 3)} dm.\n3. In Zentimeter umrechnen: rund ${f(cbTank * 10, 1)} cm Innenkante.\n4. Probe mit dem Rechner: (${f(cbTank, 3)})³ ≈ ${f(cbTankProbe, 0)}. Wandstärke und Deckel kommen beim Außenmaß noch hinzu.\n\nAchtung bei der Zusatzzeile zur Würfelkante: Sie behandelt Ihre Eingabe als cm³. Wer für 1.000 Liter einfach 1.000 eintippt, liest dort ${sec(cbFalle, 'cubeVolume')?.formattedValue} ab – das gilt nur für 1.000 cm³, also einen einzigen Liter. Für 1.000 Liter geben Sie 1.000.000 (cm³) ein oder lesen das Hauptergebnis ${f(cbFalle.primary.value as number, 0)} als Dezimeter.`,
      },
    ],
    faqs: [
      {
        question: 'Um wie viel wächst die Kantenlänge, wenn sich das Würfelvolumen verdoppelt?',
        answer: `Um den Faktor ³√2 ≈ ${f(cb(2), 4)}, also um gut ${f((cb(2) - 1) * 100, 0)} %. Erst bei achtfachem Volumen verdoppelt sich die Kante, weil ³√8 = 2.`,
      },
      {
        question: 'Wie berechnet man die Kubikwurzel in Excel?',
        answer: 'Mit =A1^(1/3) oder =POTENZ(A1;1/3). Für negative Zahlen liefert Excel damit die Fehlermeldung #ZAHL!. Abhilfe schafft =VORZEICHEN(A1)*ABS(A1)^(1/3), das ergibt für −8 korrekt −2.',
      },
      {
        question: 'Warum ist die Kubikwurzel aus 0,001 größer als die Zahl selbst?',
        answer: `Bei Zahlen zwischen 0 und 1 vergrößert das Wurzelziehen den Wert: ³√0,001 = ${f(cb(0.001), 4)} und ³√0,125 = ${f(cb(0.125), 4)}. Umgekehrt wird 0,1 durch das Hoch-drei-Nehmen kleiner (0,1³ = 0,001).`,
      },
      {
        question: 'Was ist die Kubikwurzel aus 1.000, 1 Million oder 1 Milliarde?',
        answer: `Je drei Nullen unter der Wurzel bleibt eine Null im Ergebnis: ³√1.000 = ${f(cb(1000), 0)}, ³√1.000.000 = ${f(cbMillion, 0)} und ³√1.000.000.000 = ${f(cb(1e9), 0)}. Damit lösen Sie auch ³√27.000 = ${f(cb(27000), 0)} oder ³√8.000.000 = ${f(cb(8e6), 0)} im Kopf: Kubikwurzel aus den vorderen Ziffern ziehen, dann die Anzahl der Nullen durch 3 teilen.`,
      },
      {
        question: 'Wie berechnet man den Durchmesser einer Kugel aus ihrem Volumen?',
        answer: `Stellen Sie V = 4/3 · π · r³ nach dem Radius um: r = ³√(3V : (4π)). Für eine Kugel mit 1 Liter (1.000 cm³) ist 3 · 1.000 : (4π) ≈ ${f(3000 / (4 * Math.PI), 2)}, die Kubikwurzel daraus ${f(cbKugelR, 2)} cm. Der Durchmesser beträgt also rund ${f(2 * cbKugelR, 1)} cm, gut zwei Zentimeter mehr als die Kante eines Ein-Liter-Würfels.`,
      },
    ],
  },

  'zehnerpotenzen-rechner': {
    sections: [
      {
        title: 'Zehnerpotenzen, Vorsätze und Zahlwörter von Piko bis Tera',
        content: `${table(['Zehnerpotenz', 'Dezimalzahl', 'Vorsatz (Zeichen)', 'Zahlwort'], [
          ['10¹²', '1.000.000.000.000', 'Tera (T)', 'Billion'],
          ['10⁹', '1.000.000.000', 'Giga (G)', 'Milliarde'],
          ['10⁶', '1.000.000', 'Mega (M)', 'Million'],
          ['10³', '1.000', 'Kilo (k)', 'Tausend'],
          ['10²', '100', 'Hekto (h)', 'Hundert'],
          ['10¹', '10', 'Deka (da)', 'Zehn'],
          ['10⁰', '1', '–', 'Eins'],
          ['10⁻¹', '0,1', 'Dezi (d)', 'Zehntel'],
          ['10⁻²', '0,01', 'Zenti (c)', 'Hundertstel'],
          ['10⁻³', '0,001', 'Milli (m)', 'Tausendstel'],
          ['10⁻⁶', '0,000001', 'Mikro (µ)', 'Millionstel'],
          ['10⁻⁹', '0,000000001', 'Nano (n)', 'Milliardstel'],
          ['10⁻¹²', '0,000000000001', 'Piko (p)', 'Billionstel'],
        ])}\n\nVorsicht bei englischen Texten: „billion“ ist die deutsche Milliarde (10⁹), „trillion“ die deutsche Billion (10¹²).`,
      },
      {
        title: 'Beispiele in wissenschaftlicher Schreibweise',
        content: `So gibt der Rechner bekannte Größen aus:\n\n${table(['Größe', 'Zahl', 'Notation'], ZEHNER_BEISPIELE.map(([label, x]) => [label, f(x, x < 1 ? 7 : 1), minus(zp(x))]))}\n\nVor dem Komma der Mantisse steht immer genau eine Ziffer von 1 bis 9. Schreibweisen wie 45 · 10³ sind zwar rechnerisch richtig, aber nicht normiert; korrekt ist 4,5 · 10⁴. Ein negativer Exponent macht die Zahl klein, nicht negativ.`,
      },
      {
        title: 'Jenseits von Tera und Piko: die übrigen SI-Vorsätze bis 10³⁰',
        content: `${table(['Zehnerpotenz', 'Vorsatz (Zeichen)', 'Zahlwort', 'Kehrwert', 'Vorsatz (Zeichen)'], [
          ['10¹⁵', 'Peta (P)', 'Billiarde', '10⁻¹⁵', 'Femto (f)'],
          ['10¹⁸', 'Exa (E)', 'Trillion', '10⁻¹⁸', 'Atto (a)'],
          ['10²¹', 'Zetta (Z)', 'Trilliarde', '10⁻²¹', 'Zepto (z)'],
          ['10²⁴', 'Yotta (Y)', 'Quadrillion', '10⁻²⁴', 'Yokto (y)'],
          ['10²⁷', 'Ronna (R)', 'Quadrilliarde', '10⁻²⁷', 'Ronto (r)'],
          ['10³⁰', 'Quetta (Q)', 'Quintillion', '10⁻³⁰', 'Quekto (q)'],
        ])}\n\nRonna, Quetta, Ronto und Quekto gibt es erst seit November 2022 (27. Generalkonferenz für Maß und Gewicht, Resolution 3); damit hat das SI 24 Vorsätze.\n\n**Drei typische Fehler bei Vorsätzen:**\n\n- **Groß- und Kleinschreibung verwechseln:** m ist Milli (10⁻³), M ist Mega (10⁶). Zwischen 1 mW und 1 MW liegt der Faktor 10⁹.\n- **Vorsätze stapeln:** „Mikrokilogramm“ gibt es nicht. Bei der Masse hängt der Vorsatz am Gramm: 10⁻⁶ kg = 10⁻³ g = 1 mg.\n- **Vorsatz und Exponent doppelt zählen:** 3 km² sind 3 · (10³ m)² = 3 · 10⁶ m², nicht 3 · 10³ m². Der Exponent der Einheit gilt auch für den Vorsatz.`,
      },
      {
        title: 'Umrechnen mit Zehnerpotenzen: 576 Nanogramm und 1e+40 Sekunden',
        content: `**576 Nanogramm in Gramm:**\n\n1. Nano bedeutet 10⁻⁹: 576 ng = 576 · 10⁻⁹ g.\n2. Die 576 normieren – der Rechner liefert ${zpMin(NG_WERT)}, also Mantisse ${sec(ngNorm, 'mantissa')?.formattedValue} und Exponent ${num(ngNorm, 'exponent')}.\n3. Exponenten addieren: ${num(ngNorm, 'exponent')} + (−9) = ${f(num(ngNorm, 'exponent') - 9, 0)}. Ergebnis: 576 ng = ${zpMin(NG_WERT * 1e-9)} g.\n\n${table(['576 ng in', 'Faktor gegenüber ng', 'Dezimalzahl', 'Notation (Rechner)'], NG_ZEILEN.map(([einheit, faktor, x]) => [einheit, faktor, f(x, 14), zpMin(x)]))}\n\n**10⁴⁰ Sekunden in Stunden:** Eine Stunde hat 3.600 s = 3,6 · 10³ s. Geteilt wird die Mantisse, die Exponenten werden subtrahiert: 10⁴⁰ : (3,6 · 10³) = ${f(sekStundenRoh, 4)} · 10³⁷. Die Mantisse ist kleiner als 1, also das Komma eine Stelle nach rechts und den Exponenten um 1 senken: **${zpMin(sekStunden)} Stunden**. Das sind ${zpMin(sekTage)} Tage oder ${zpMin(sekJahre)} Jahre (Jahr zu 365,25 Tagen).\n\nIn das Eingabefeld dieses Rechners können Sie die E-Schreibweise am Computer direkt eintippen, etwa 1e40 oder 576e-9. Fehlt auf der Handytastatur das „e“, geben Sie die Zahl ausgeschrieben ein.`,
      },
    ],
    faqs: [
      {
        question: 'Warum ist 10 hoch 0 gleich 1?',
        answer: 'Beim Teilen von Zehnerpotenzen werden die Exponenten subtrahiert: 10³ : 10³ = 10³⁻³ = 10⁰. Gleichzeitig ist 1.000 : 1.000 = 1. Also muss 10⁰ = 1 sein. Nach derselben Regel ist 10⁻¹ = 1 : 10 = 0,1.',
      },
      {
        question: 'Wie viele Nullen haben Million, Milliarde und Billion?',
        answer: 'Eine Million hat 6 Nullen (10⁶), eine Milliarde 9 (10⁹), eine Billion 12 (10¹²) und eine Billiarde 15 (10¹⁵). Im Deutschen wechseln sich die Endungen -illion und -illiarde in Dreierschritten ab.',
      },
      {
        question: 'Wie schreibt man 3,2 · 10⁻⁴ als normale Dezimalzahl?',
        answer: `Verschieben Sie das Komma um 4 Stellen nach links und füllen Sie mit Nullen auf: 0,00032. Umgekehrt gibt der Rechner für 0,00032 die Notation ${minus(zp(0.00032))} aus.`,
      },
      {
        question: 'Was ist 10⁻⁶ und wie schreibt man es als Zahl?',
        answer: `10⁻⁶ ist 1 : 1.000.000 = 0,000001, also ein Millionstel; der Vorsatz dafür heißt Mikro (µ). Der Rechner zeigt für 0,000001 die Notation ${zpMin(0.000001)}. Beispiele: 1 µm = 10⁻⁶ m = 0,001 mm, und 1 mg = 10⁻⁶ kg.`,
      },
      {
        question: 'Wie teilt man Zahlen in wissenschaftlicher Schreibweise?',
        answer: `Mantissen teilen, Exponenten subtrahieren: (6 · 10⁹) : (3 · 10⁵) = 2 · 10⁹⁻⁵ = 2 · 10⁴. Kommt eine Mantisse unter 1 heraus, wird nachnormiert: (1,2 · 10⁸) : (4 · 10³) = 0,3 · 10⁵ = ${zpMin(zpDivision)}.`,
      },
    ],
  },

  'modulo-rechner': {
    sections: [
      {
        title: 'Modulo-Aufgaben aus dem Alltag',
        content: `${table(['Frage', 'Rechnung', 'Ergebnis'], [
          ['Heute ist Montag. Welcher Wochentag ist in 100 Tagen?', `100 mod 7 = ${modWoche.primary.value}`, WOCHENTAGE[modWoche.primary.value as number]],
          ['Es ist 22 Uhr. Wie spät ist es in 15 Stunden?', `37 mod 24 = ${modUhr.primary.value}`, `${modUhr.primary.value} Uhr`],
          ['Wie viele Stunden und Minuten sind 157 Minuten?', `157 mod 60 = ${modMin.primary.value}, Quotient ${num(modMin, 'quotient')}`, `${num(modMin, 'quotient')} h ${modMin.primary.value} min`],
          ['1.000 Eier in 6er-Kartons: wie viele bleiben übrig?', `1000 mod 6 = ${modEier.primary.value}`, `${num(modEier, 'quotient')} volle Kartons, ${modEier.primary.value} Eier übrig`],
          ['Ist 2.027 gerade oder ungerade?', `2027 mod 2 = ${modGerade.primary.value}`, modGerade.primary.value === 0 ? 'gerade' : 'ungerade'],
        ])}`,
      },
      {
        title: 'Negative Zahlen: warum −7 mod 3 hier 2 ergibt',
        content: `Der Rechner folgt der mathematischen Konvention, dass der Rest nie negativ ist (0 ≤ r < b). Für −7 und 3 ergibt sich die Zerlegung ${minus(String(sec(modNeg, 'decomp')?.formattedValue))}, also Rest **${modNeg.primary.value}**.\n\nProgrammiersprachen rechnen hier unterschiedlich: In JavaScript, Java und C liefert -7 % 3 den Wert −1, weil dort zur Null hin gerundet wird. Python (-7 % 3) und Excel (=REST(-7;3)) geben wie dieser Rechner 2 aus. Wer Code prüft, sollte deshalb wissen, welche Variante die Sprache verwendet.`,
      },
      {
        title: 'Vergleichstabelle: negativer Dividend in Excel, Python und JavaScript',
        content: `${table(['Aufgabe', 'Dieser Rechner, Excel REST, Python %', 'JavaScript, Java, C, C# %'], modNegRows)}\n\nDie mittlere Spalte rundet den Quotienten ab (Excel: =REST(a;b) = a − b · GANZZAHL(a/b)), die rechte kürzt ihn zur Null hin. Gleich sind beide Varianten nur, wenn der Rest 0 ist oder Dividend und Divisor dasselbe Vorzeichen haben.\n\nIn JavaScript oder Java erhalten Sie das Ergebnis der mittleren Spalte mit ((a % b) + b) % b – genau diese Formel steckt auch in diesem Rechner. Bei negativem Divisor übernimmt Excel dessen Vorzeichen: =REST(7;−3) ergibt −2.`,
      },
      {
        title: 'Uhrzeit und Wochentag Schritt für Schritt: mod 1.440, mod 24 und mod 7',
        content: `**Ankunftszeit eines Nachtflugs:** Abflug 21:40 Uhr, Flugdauer 11 h 35 min.\n\n1. Abflug in Minuten seit Mitternacht: 21 · 60 + 40 = ${f(modFlugStart, 0)}.\n2. Flugdauer addieren: ${f(modFlugStart, 0)} + ${modFlugDauer} = ${f(modFlugStart + modFlugDauer, 0)} Minuten.\n3. Ein Tag hat 1.440 Minuten: ${f(modFlugStart + modFlugDauer, 0)} mod 1.440 = ${modFlug.primary.value}, Quotient ${num(modFlug, 'quotient')} – also am Folgetag.\n4. ${modFlug.primary.value} mod 60 = ${modFlugStd.primary.value} bei Quotient ${num(modFlugStd, 'quotient')}: Ankunft ${num(modFlugStd, 'quotient')}:${String(modFlugStd.primary.value).padStart(2, '0')} Uhr in der Zeit des Abflugorts. Eine Zeitverschiebung rechnen Sie danach dazu.\n\n**Rückwärts rechnen:** Eine Achtstundenschicht endet um 6 Uhr. Beginn: (6 − 8) mod 24 = −2 mod 24 = **${modSchicht.primary.value} Uhr** am Vortag. Hier zahlt sich der nicht negative Rest aus; JavaScript würde −2 liefern.\n\n**Wochentag im Folgejahr:** Der 24.12.2026 ist ein ${WOCHENTAGE[modHeiligabend]}. Bis zum 24.12.2027 vergehen 365 Tage, und 365 mod 7 = ${mod(365, 7).primary.value}: Heiligabend 2027 fällt auf einen ${WOCHENTAGE[modHa2027]}. Bis 2028 liegt der 29. Februar dazwischen, 366 mod 7 = ${mod(366, 7).primary.value}, also ${WOCHENTAGE[modHa2028]}.`,
      },
    ],
    faqs: [
      {
        question: 'Was bedeutet „kongruent modulo“?',
        answer: `Zwei Zahlen sind kongruent modulo b, wenn sie bei Division durch b denselben Rest lassen. 17 mod 12 = ${modKongruent.primary.value}, also gilt 17 ≡ 5 (mod 12). Auf einer 12-Stunden-Uhr zeigt 17 Uhr deshalb dasselbe wie 5 Uhr.`,
      },
      {
        question: 'Wie rechnet man Modulo mit einem Taschenrechner ohne Mod-Taste?',
        answer: `Teilen, Nachkommastellen abschneiden, zurückmultiplizieren und abziehen. Für 1234 mod 17: 1234 : 17 = 72,58…, also ${num(modTR, 'quotient')}. ${num(modTR, 'quotient')} · 17 = ${num(modTR, 'quotient') * 17}, und 1234 − ${num(modTR, 'quotient') * 17} = ${modTR.primary.value}.`,
      },
      {
        question: 'Was ergibt a mod b, wenn a kleiner als b ist?',
        answer: `Dann ist der Rest die Zahl a selbst, weil b gar nicht hineinpasst: 5 mod 8 = ${modKlein.primary.value} bei einem Quotienten von ${num(modKlein, 'quotient')}.`,
      },
      {
        question: 'Kann man Modulo auch mit Kommazahlen rechnen?',
        answer: `Mathematisch ja: 7,5 mod 2 = 1,5, denn 7,5 = 3 · 2 + 1,5. Excel rechnet so, =REST(7,5;2) ergibt 1,5. Dieser Rechner ist für ganze Zahlen gebaut und nutzt nur den ganzzahligen Teil der Eingabe; für 7,5 und 2 zeigt er deshalb Rest ${modKomma.primary.value}. Kommazahlen rechnen Sie mit a − b · GANZZAHL(a/b) von Hand: 7,5 − 2 · 3 = 1,5.`,
      },
      {
        question: 'Wie prüft man mit Modulo, ob ein Jahr ein Schaltjahr ist?',
        answer: `Im gregorianischen Kalender gilt: Jahr mod 4 = 0 bedeutet Schaltjahr, außer bei Jahr mod 100 = 0 – dann nur, wenn auch Jahr mod 400 = 0 ist. 2028 mod 4 = ${modSj2028.primary.value}, also Schaltjahr. 2100 ist zwar durch 100 teilbar, aber 2100 mod 400 = ${modSj2100.primary.value}: kein Schaltjahr. 2000 mod 400 = ${modSj2000.primary.value}, deshalb hatte 2000 einen 29. Februar.`,
      },
    ],
    workedExamples: [
      {
        title: 'Beispiel mit negativer Zahl: −7 mod 3',
        description: `${minus(String(sec(modNeg, 'decomp')?.formattedValue))}. Der Rest ist ${modNeg.primary.value}, nicht −1.`,
        inputs: { dividend: -7, divisor: 3 },
        resultSummary: `${modNeg.primary.value} (Quotient ${f(num(modNeg, 'quotient'), 0)})`,
      },
    ],
  },

  promillerechner: {
    sections: [
      {
        title: 'Umrechnungstabelle Promille, Prozent und Dezimalzahl',
        content: `Die rechte Spalte zeigt den Anteil an einem Grundwert von 250.000 €, etwa einer Versicherungs- oder Kaufsumme.\n\n${table(['Promille', 'Prozent', 'Dezimalfaktor', 'von 250.000 €'], PROMILLE_STUFEN.map((p) => {
          const r = pm(p, 250000);
          return [`${f(p, 1)} ‰`, sec(r, 'inPct')?.formattedValue as string, f(num(r, 'decimal'), 4), `${f(r.primary.value as number)} €`];
        }))}`,
      },
      {
        title: 'Promillesatz aus Betrag und Grundwert zurückrechnen',
        content: `Kennen Sie nur den Betrag und den Grundwert, teilen Sie beide und multiplizieren mit 1.000. Beispiel: Ein Jahresbeitrag von 180 € bei einer Versicherungssumme von 400.000 € entspricht 180 : 400.000 · 1.000 = **${f(pmPraemie)} ‰**. Die Probe im Rechner mit ${f(pmPraemie)} ‰ von 400.000 ergibt wieder ${f(pmProbe.primary.value as number)} €.\n\nDer häufigste Fehler ist ein vertauschtes Zeichen: 5 % von 10.000 € sind 500 €, 5 ‰ nur ${f(pmFehler.primary.value as number, 0)} €. Wer ‰ und % verwechselt, liegt immer genau um den Faktor 10 daneben.`,
      },
      {
        title: 'Schnelltabelle: Promille von 1.000, 10.000 und 100.000',
        content: `Jede Zeile beantwortet eine Frage wie „2 Promille von 10.000“ oder „13 Promille in Prozent“ direkt. Für einen zehnmal größeren Grundwert verschieben Sie das Komma im Ergebnis um eine Stelle nach rechts.\n\n${table(['Promille', 'Prozent', 'von 1.000', 'von 10.000', 'von 100.000'], pmSchnellRows)}\n\nDie letzte Zeile kennen Käufer von Immobilien: § 11 Abs. 1 GrEStG nennt für die Grunderwerbsteuer 3,5 %, also 35 ‰. Die Bundesländer dürfen allerdings eigene Sätze festlegen, maßgeblich ist der Satz des Landes, in dem das Grundstück liegt.\n\nSuchen Sie den Alkoholgehalt im Blut, ist dieser Rechner der falsche: Die Blutalkoholkonzentration schätzt der [Promillerechner nach Widmark](/rechner/promillerechner-widmark/) aus Getränken, Körpergewicht und Zeit.`,
      },
      {
        title: 'Grundsteuer: der Messbetrag in Promille, Schritt für Schritt',
        content: `Bei der Grundsteuer steht der Promillesatz direkt im Gesetz. § 15 Abs. 1 GrStG legt im Bundesmodell **0,31 ‰** für bebaute Wohngrundstücke und **0,34 ‰** für unbebaute Grundstücke fest. Rechenweg für einen Grundsteuerwert von ${f(pmGrStWert, 0)} € laut Bescheid des Finanzamts:\n\n- **Schritt 1:** Promillewert 0,31 und Grundwert ${f(pmGrStWert, 0)} eingeben. Der Rechner liefert den Messbetrag von **${pmEur(pmGrStWohnen)}** (Dezimalfaktor ${f(num(pmGrStWohnen, 'decimal'), 5)}).\n- **Schritt 2:** Den Messbetrag mit dem Hebesatz der Gemeinde multiplizieren. Bei einem Beispiel-Hebesatz von ${pmGrStHebesatz} % sind das ${pmEur(pmGrStWohnen)} · ${f(pmGrStHebesatz / 100, 1)} = **${pmEur(pmGrStJahr)} Grundsteuer im Jahr**.\n- **Zum Vergleich:** Als unbebautes Grundstück ergäben 0,34 ‰ einen Messbetrag von ${pmEur(pmGrStUnbebaut)}.\n\nMehrere Länder haben eigene Grundsteuergesetze mit anderen Rechenwegen. Steht der Messbetrag bereits im Grundsteuermessbescheid, rechnen Sie direkt mit ihm weiter; Hebesatz und Ermäßigungen berücksichtigt der [Grundsteuer-Rechner](/rechner/grundsteuer-reform-rechner/).`,
      },
    ],
    faqs: [
      {
        question: 'Wie viel sind 2 Promille von 10.000?',
        answer: `${f(pm2von10000.primary.value as number, 0)}. Der Rechenweg: 10.000 : 1.000 = 10, mal 2 ergibt ${f(pm2von10000.primary.value as number, 0)}. Als Prozentsatz sind 2 ‰ gleich ${f(num(pm2von10000, 'inPct'), 1)} %, als Dezimalfaktor ${f(num(pm2von10000, 'decimal'), 3)}. Bei 10.000 € sind es also ${pmEur(pm2von10000)}, bei 10.000 m² genau ${f(pm2von10000.primary.value as number, 0)} m².`,
      },
      {
        question: 'Wie viel Prozent sind 13 Promille?',
        answer: `${f(num(pm13, 'inPct'), 1)} %, denn Promille geteilt durch 10 ergibt Prozent. Als Dezimalzahl sind 13 ‰ gleich ${f(num(pm13, 'decimal'), 3)}. Auf 2.500 € angewandt ergeben 13 ‰ einen Betrag von ${pmEur(pm13)}, genau so viel wie ${f(num(pm13, 'inPct'), 1)} % von 2.500 €.`,
      },
      {
        question: 'Wie rechnet man Prozent in Promille um?',
        answer: 'Mit 10 multiplizieren: 2,5 % = 25 ‰ und 0,3 % = 3 ‰. In die Gegenrichtung teilen Sie durch 10, etwa 0,8 ‰ = 0,08 %.',
      },
      {
        question: 'Was bedeutet ein Gefälle von 20 Promille?',
        answer: `20 ‰ heißt 20 mm Höhenunterschied je Meter Länge, also 2 %. Auf 8 Meter (800 cm) ergibt das ${f(pmGefaelle.primary.value as number, 0)} cm Gefälle.`,
      },
      {
        question: 'Wie hängen Promille und ppm zusammen?',
        answer: 'ppm (parts per million) ist ein Millionstel, Promille ein Tausendstel. Daher gilt 1 ‰ = 1.000 ppm und 1 ppm = 0,001 ‰. Kleine Konzentrationen in Wasser oder Luft werden deshalb meist in ppm statt in Promille angegeben.',
      },
    ],
  },

  bruchrechner: {
    sections: [
      {
        title: 'Häufige Fehler beim Bruchrechnen und die richtige Lösung',
        content: `${table(['Aufgabe', 'Typischer Fehler', 'Richtig (Ergebnis des Rechners)'], BRUCH_FEHLER.map(([aufgabe, falsch, r]) => [aufgabe, falsch, brText(r)]))}\n\nDer Grundfehler in den ersten beiden Zeilen ist immer derselbe: Zähler und Nenner werden einzeln verrechnet, obwohl beim Plus- und Minusrechnen nur gleichnamige Brüche zusammengefasst werden dürfen.`,
      },
      {
        title: 'Gemischte Zahlen und ganze Zahlen eingeben',
        content: `Der Rechner arbeitet mit Zähler und Nenner. Gemischte Zahlen wandeln Sie vorher um: Ganze mal Nenner plus Zähler. Aus 2 1/3 wird (2 · 3 + 1)/3 = 7/3, aus 1 3/4 wird 7/4. Die Aufgabe 2 1/3 + 1 3/4 geben Sie also als 7/3 + 7/4 ein und erhalten ${brText(brGemischt)}.\n\nGanze Zahlen schreiben Sie mit Nenner 1 (3 = 3/1). Negative Brüche entstehen, indem Sie das Minuszeichen in den Zähler setzen.`,
      },
      {
        title: 'Mit 1/2, 1/3, 1/4 und 2/3 rechnen: Kehrwert, Teilen, Anteil',
        content: `Die meisten Aufgaben mit diesen Brüchen sind eine von fünf Rechnungen. Alle Werte stammen aus dem Rechner, als Beispielzahl dient 60:\n\n${table(['Bruch', 'Kehrwert', '60 ÷ Bruch', 'Bruch von 60', 'Bruch ÷ 2', 'Bruch + 1/2'], brBasisRows)}\n\n- **Kehrwert:** Zähler und Nenner tauschen. Im Rechner: Nenner als Zähler eingeben, mal 1/1.\n- **Durch einen Bruch teilen** heißt mit dem Kehrwert malnehmen: Wer 60 durch 1/4 teilt, fragt „wie oft passt ein Viertel in 60?“, und das ist 60 · 4. Das Ergebnis wird größer, nicht kleiner.\n- **„Bruch von“ bedeutet mal:** 2/3 von 60 ist 2/3 × 60/1.\n- **Halbieren:** Den Nenner verdoppeln (3/4 ÷ 2 = 3/8). Ist der Zähler gerade wie bei 2/3, geht es auch kürzer über den Zähler: 2/3 ÷ 2 = 1/3.`,
      },
      {
        title: 'Negative Brüche: das Minuszeichen davor',
        content: `Ein Minus vor dem Bruch gehört zum ganzen Bruch: −1/2 = (−1)/2 = 1/(−2). Im Rechner tippen Sie es in das Zählerfeld, also −1 als Zähler und 2 als Nenner. Ein Minus im Nenner rechnet der Rechner ebenfalls richtig um: Das Ergebnis zeigt das Vorzeichen immer im Zähler, auch beim Teilen durch einen negativen Bruch.\n\n${table(['Aufgabe', 'Ergebnis des Rechners'], BRUCH_NEGATIV.map(([aufgabe, r]) => [aufgabe, minus(brText(r))]))}\n\nEs gelten die Vorzeichenregeln wie bei ganzen Zahlen: minus mal minus ergibt plus, minus mal plus ergibt minus. Bei negativen gemischten Zahlen bezieht sich das Minus auf beide Teile: −2 1/2 bedeutet −(2 + 1/2) = −5/2 und nicht −2 + 1/2.`,
      },
      {
        title: 'Drei oder mehr Brüche, mal und plus gemischt',
        content: `Der Rechner verknüpft zwei Brüche pro Durchgang. Bei längeren Aufgaben übernehmen Sie das Ergebnis als ersten Bruch der nächsten Rechnung.\n\n**Beispiel 1/4 + 1/5 + 1/2 + 2:**\n\n${table(['Durchgang', 'Eingabe', 'Ergebnis'], [
          ['1', '1/4 + 1/5', brText(brKette1)],
          ['2', `${brText(brKette1)} + 1/2`, brText(brKette2)],
          ['3', `${brText(brKette2)} + 2/1`, `${brText(brKette3)} (${brDez(brKette3)})`],
        ])}\n\n**Punkt vor Strich gilt auch bei Brüchen.** In 1/2 + 2/3 × 3/4 rechnen Sie zuerst 2/3 × 3/4 = ${brText(brPunkt1)}, dann 1/2 + ${brText(brPunkt1)} = ${brText(brPunkt2)}. Wer stur von links nach rechts tippt, rechnet in Wahrheit (1/2 + 2/3) × 3/4 und erhält ${brText(brKlammer2)}, ein anderes Ergebnis. Bei Klammern rechnen Sie die Klammer zuerst und verwenden ihr Ergebnis weiter.`,
      },
    ],
    faqs: [
      {
        question: 'Wie teilt man einen Bruch durch eine ganze Zahl?',
        answer: `Die ganze Zahl als Bruch mit Nenner 1 schreiben und mit dem Kehrwert multiplizieren: 3/4 ÷ 2 = 3/4 × 1/2 = ${brText(brGanz)}. Man kann auch einfach den Nenner mit der Zahl multiplizieren.`,
      },
      {
        question: 'Wie findet man heraus, welcher von zwei Brüchen größer ist?',
        answer: `Ziehen Sie die Brüche voneinander ab. 5/8 − 3/5 ergibt ${brText(brVergleich)}, ein positives Ergebnis, also ist 5/8 größer. Alternativ beide auf den Hauptnenner 40 bringen: 25/40 gegen 24/40.`,
      },
      {
        question: 'Wie berechnet man einen Bruchteil von einer Zahl, etwa 3/5 von 40?',
        answer: `Der Bruch wird mit der Zahl multipliziert: 3/5 × 40/1 = ${brText(brVon)}. Kurz gerechnet: 40 : 5 = 8, dann 8 · 3 = 24.`,
      },
      {
        question: 'Was ist 1 3/4 durch 2?',
        answer: `${brText(brEinDreiviertel)}, als Dezimalzahl ${brDez(brEinDreiviertel)}. Zuerst die gemischte Zahl umwandeln: 1 3/4 = (1 · 4 + 3)/4 = 7/4. Dann durch 2/1 teilen, also mit 1/2 malnehmen: 7/4 × 1/2 = 7/8. Im Rechner: Zähler 7, Nenner 4, ÷, Zähler 2, Nenner 1.`,
      },
      {
        question: 'Dividiere 80 durch 1/4 und subtrahiere 4: Was kommt heraus?',
        answer: `${brText(brAchtzigMinus)}. Schritt 1: 80 ÷ 1/4 = 80 × 4 = ${brText(brAchtzig)}. Schritt 2: ${brText(brAchtzig)} − 4 = ${brText(brAchtzigMinus)}. Der häufige Fehler ist 80 · 1/4 = 20 zu rechnen; das wäre „ein Viertel von 80“, nicht „80 geteilt durch ein Viertel“.`,
      },
      {
        question: 'Wie viel ist 1/4 + 1/5 + 1/2 + 2?',
        answer: `${brText(brKette3)}, dezimal ${brDez(brKette3)}. Der Hauptnenner von 4, 5 und 2 ist 20: 5/20 + 4/20 + 10/20 = 19/20, dazu 2 = 40/20 ergibt 59/20.`,
      },
    ],
  },

  'quersumme-rechner': {
    sections: [
      {
        title: 'Teilbarkeitsregeln mit Beispielen',
        content: `${table(['Teiler', 'Regel', 'Beispiel', 'Prüfung'], TEILBARKEIT.map(([d, regel, n, pruefung]) => [d, regel, f(n, 0), pruefung]))}\n\nDie alternierende Quersumme bildet man von rechts: Bei 918.082 rechnet man 2 − 8 + 0 − 8 + 1 − 9 = ${f(altQs(918082), 0)}, und −22 ist durch 11 teilbar. Für 7 gibt es keine vergleichbar einfache Regel, dort ist schriftliches Teilen meist schneller.`,
      },
      {
        title: 'Neunerprobe: Multiplikationen mit der Quersumme kontrollieren',
        content: `Prüfen wir 347 · 28 = ${f(neunerProdukt, 0)}:\n\n- Einstellige Quersumme von 347: ${neunerA}, von 28: ${neunerB}.\n- Diese multiplizieren: ${neunerA} · ${neunerB} = ${neunerA * neunerB}, einstellig ${neunerProduktIter}.\n- Einstellige Quersumme des Ergebnisses ${f(neunerProdukt, 0)}: ${neunerErgebnis}. Beide Werte stimmen überein, die Probe ist bestanden.\n\nDie Neunerprobe hat eine Lücke: Ein Zahlendreher fällt nicht auf. Auch das falsche Ergebnis ${f(neunerDreher, 0)} liefert die einstellige Quersumme ${qsIter(neunerDreher)} und würde die Probe bestehen.`,
      },
      {
        title: 'Prüftabelle: durch 3, 9 und 11 teilbar?',
        content: `Quersumme, einstellige Quersumme und das Urteil zur 3 stammen aus dem Rechner, die Spalte zur 9 folgt aus derselben Quersumme. Die alternierende Quersumme für die 11 ist von rechts gerechnet. Jede Zeile ist zusätzlich durch echtes Teilen kontrolliert.\n\n${table(['Zahl', 'Quersumme', 'einstellig', 'durch 3', 'durch 9', 'alternierend', 'durch 11'], qsTestRows)}\n\nIst eine Zahl wie 5.643 durch 9 und durch 11 teilbar, ist sie auch durch 99 teilbar: 5.643 : 99 = ${f(5643 / 99, 0)}. Die letzte Zeile zeigt, dass die Regeln bei beliebig langen Zahlen funktionieren; der Rechner liest die Eingabe als Ziffernfolge, sodass auch Zahlen mit 20 oder mehr Stellen keine Rundungsfehler bekommen.`,
      },
      {
        title: 'Typische Fehler bei den Quersummenregeln',
        content: `- **Durch 3 heißt nicht durch 9:** 1.353 hat die Quersumme ${qs(1353).primary.value}. Das reicht für die 3 (1.353 : 3 = ${f(1353 / 3, 0)}), aber nicht für die 9.\n- **Die normale Quersumme hilft bei der 11 nicht:** 8.877 hat die Quersumme ${qs(8877).primary.value} und ist trotzdem durch 11 teilbar (8.877 : 11 = ${f(8877 / 11, 0)}). Entscheidend ist die alternierende Quersumme 7 − 7 + 8 − 8 = ${f(altQs(8877), 0)}.\n- **Einstellige Quersumme richtig lesen:** Bei 399 ergibt sich ${qsStufe.primary.value}, einstellig ${qsStufeIter}. Durch 9 teilbar ist eine Zahl nur bei der einstelligen Quersumme 9, durch 3 bei 3, 6 oder 9. 399 ist also durch 3 teilbar (${f(399 / 3, 0)}), nicht durch 9.\n- **Zusammengesetzte Teiler brauchen zwei Regeln:** 4.725 ist mit der Quersumme ${qs(4725).primary.value} durch 9 teilbar, endet aber auf 5 und ist ungerade, also weder durch 6 noch durch 18 teilbar.\n- **Beim Kürzen zuerst die 3 prüfen:** Der Bruch 1.353/4.725 lässt sich durch 3 kürzen, weil beide Quersummen (${qs(1353).primary.value} und ${qs(4725).primary.value}) durch 3 teilbar sind. Es entsteht ${f(1353 / 3, 0)}/${f(4725 / 3, 0)}; der Zähler hat nun die Quersumme ${qs(1353 / 3).primary.value}, ein weiterer Faktor 3 steckt nicht mehr darin.`,
      },
    ],
    faqs: [
      {
        question: 'Welche Quersumme hat die Jahreszahl 2026?',
        answer: `2 + 0 + 2 + 6 = ${qs2026.primary.value}, einstellig ${num(qs2026, 'iter')}. Da ${qs2026.primary.value} nicht durch 3 teilbar ist, ist auch 2026 weder durch 3 noch durch 9 teilbar.`,
      },
      {
        question: 'Ändert sich die Quersumme, wenn man die Ziffern vertauscht?',
        answer: `Nein. 7452 und 2547 haben beide die Quersumme ${qs(2547).primary.value}, deshalb sind beide durch 9 teilbar. Genau darum kann die Neunerprobe vertauschte Ziffern nicht erkennen.`,
      },
      {
        question: 'Was macht der Rechner mit Komma oder Minuszeichen?',
        answer: `Er wertet nur die Ziffern aus und ignoriert alle anderen Zeichen. Für −12,75 rechnet er 1 + 2 + 7 + 5 = ${qsKomma.primary.value}. Für Teilbarkeitsregeln sind ohnehin nur ganze Zahlen sinnvoll.`,
      },
      {
        question: 'Warum funktioniert die Quersummenregel für 3 und 9?',
        answer: `Weil 10, 100 und 1.000 jeweils um 1 größer sind als ein Vielfaches von 9 (9, 99, 999). So lässt sich 5.643 = 5 · 1.000 + 6 · 100 + 4 · 10 + 3 als (5 · 999 + 6 · 99 + 4 · 9) + (5 + 6 + 4 + 3) schreiben. Die erste Klammer ist immer durch 9 und damit auch durch 3 teilbar, über die Teilbarkeit entscheidet also nur die zweite, die Quersumme ${qs5643.primary.value}. Bei der 11 wirkt dasselbe Prinzip mit wechselnden Vorzeichen, weil 10 um 1 kleiner ist als 11.`,
      },
      {
        question: 'Was verrät die einstellige Quersumme über den Rest beim Teilen durch 9?',
        answer: `Sie ist genau dieser Rest, nur erscheint der Rest 0 als 9. Für 9.475 liefert der Rechner die einstellige Quersumme ${num(qs9475, 'iter')}, und tatsächlich ergibt 9.475 : 9 = ${f(Math.floor(9475 / 9), 0)} Rest ${rest9475}. Zeigt der Rechner 9 an, geht die Division ohne Rest auf.`,
      },
    ],
  },

  'teiler-vielfache-rechner': {
    sections: [
      {
        title: 'Zahlen mit besonders vielen Teilern',
        content: `${table(['Zahl', 'Anzahl der Teiler'], TEILER_REICH.map((n) => [f(n, 0), teilerAnzahl(n)]))}\n\nZahlen wie 60 und 360 lassen sich gleichmäßig in sehr viele Teile zerlegen. Eine Stunde mit 60 Minuten teilt sich ganzzahlig in Hälften, Drittel, Viertel, Fünftel, Sechstel, Zehntel, Zwölftel, Fünfzehntel, Zwanzigstel und Dreißigstel.`,
      },
      {
        title: 'Die Teileranzahl aus der Primfaktorzerlegung ablesen',
        content: `Schreiben Sie die Zahl als Produkt von Primzahlpotenzen, erhöhen Sie jeden Exponenten um 1 und multiplizieren Sie:\n\n- 360 = 2³ · 3² · 5¹ → (3 + 1) · (2 + 1) · (1 + 1) = 24 Teiler, der Rechner zählt ${teilerAnzahl(360)}.\n- 72 = 2³ · 3² → 4 · 3 = 12 Teiler, der Rechner zählt ${teilerAnzahl(72)}.\n- 36 = 2² · 3² → 3 · 3 = 9 Teiler, der Rechner zählt ${teilerAnzahl(36)}.\n\nAn der 36 sieht man eine Besonderheit: Nur Quadratzahlen haben eine ungerade Teileranzahl, weil bei ihnen ein Teilerpaar aus zwei gleichen Zahlen besteht (6 · 6).`,
      },
      {
        title: 'Wie viele Teiler haben 121, 60 und 625?',
        content: `Diese Zahlen werden besonders oft nachgeschlagen. Anzahl und Teilermenge stammen direkt aus dem Rechner:\n\n${table(['Zahl', 'Primfaktorzerlegung', 'Anzahl der Teiler', 'Alle Teiler'], teilerGesuchtRows)}\n\n**121** ist das Quadrat der Primzahl 11 und kommt deshalb nur auf ${teilerAnzahl(121)} Teiler. **625** = 5⁴ ist eine reine Primzahlpotenz: Exponent plus 1 ergibt 4 + 1 = ${teilerAnzahl(625)} Teiler, und alle davon sind Fünferpotenzen. **60** erreicht dagegen ${teilerAnzahl(60)} Teiler, obwohl 625 mehr als zehnmal so groß ist. Drei verschiedene Primfaktoren lassen sich eben viel öfter kombinieren als ein einziger Primfaktor mit hohem Exponenten.`,
      },
      {
        title: 'Die teilerreichsten Zahlen bis 100.000',
        content: `Welche Zahl hat in einem Bereich die meisten Teiler? Wir haben alle Zahlen bis 100.000 durchgezählt, die Teileranzahl in der Tabelle liefert der Rechner:\n\n${table(['Bereich', 'Zahl(en) mit den meisten Teilern', 'Anzahl der Teiler'], teilerRekordRows)}\n\nAb 1.000 verdoppelt sich der Höchstwert mit jeder Zehnerstufe: ${teilerRekordRows.slice(2).map((r) => r[2]).join(', ')}. Die Spitzenreiter bestehen aus den kleinsten Primzahlen, und die Exponenten werden nach hinten kleiner: 840 = 2³ · 3 · 5 · 7, 83.160 = 2³ · 3³ · 5 · 7 · 11. Wer für Stückelungen, Raster oder Gruppeneinteilungen eine gut teilbare Zahl sucht, fährt mit solchen Produkten besser als mit runden Zehnerzahlen: 1.000 hat ${teilerAnzahl(1000)} Teiler, das kleinere 840 schon ${teilerAnzahl(840)}.`,
      },
      {
        title: 'Ist eine Zahl Teiler einer anderen? Vorgehen und typische Fehler',
        content: `Ob d ein Teiler von n ist, entscheidet allein der Rest der Division:\n\n1. **Teilen:** 234 : 18 = 13 Rest 0, also ist 18 ein Teiler von 234. Der Rechner führt die 18 in der Teilermenge von 234.\n2. **Gegenprobe:** 18 · 13 = 234. Damit ist 234 zugleich ein Vielfaches von 18 und von 13.\n3. **Ohne Division über Primfaktoren:** 18 = 2 · 3² steckt vollständig in 234 = 2 · 3² · 13.\n\nTypische Fehler:\n\n- **Richtung vertauscht:** „18 teilt 234“ heißt, dass 234 das Vielfache ist. Umgekehrt ist 234 natürlich kein Teiler von 18.\n- **Zwei Teiler einfach multipliziert:** 12 ist durch 4 und durch 6 teilbar, aber nicht durch 24, die Teilermenge lautet nur ${teilerText(12)}. Sicher funktioniert das Multiplizieren nur bei teilerfremden Teilern wie 3 und 5, die zusammen 15 ergeben.\n- **1 und die Zahl selbst vergessen:** Wer bei 121 nur die 11 notiert, zählt einen Teiler statt ${teilerAnzahl(121)}.\n- **Wurzel doppelt gezählt:** Bei 144 = 12 · 12 ist die 12 nur ein einziger Teiler. Richtig sind ${teilerAnzahl(144)} Teiler, nicht 16.`,
      },
    ],
    faqs: [
      {
        question: 'Was ist der Unterschied zwischen Teilern und Vielfachen?',
        answer: 'Teiler sind die Zahlen, durch die man eine Zahl ohne Rest teilen kann, Vielfache entstehen durch Multiplizieren. Die Zahl 6 hat genau vier Teiler (1, 2, 3, 6), aber unendlich viele Vielfache (6, 12, 18, 24 …). Jede Zahl ist zugleich ihr eigener größter Teiler und ihr kleinstes positives Vielfaches.',
      },
      {
        question: 'Ist 1 eine Primzahl?',
        answer: `Nein. Eine Primzahl hat genau zwei verschiedene Teiler, die 1 und sich selbst. Die 1 hat nur ${teiler1} Teiler, deshalb zählt sie nicht dazu. Die kleinste Primzahl ist 2.`,
      },
      {
        question: 'Welche Zahlen unter 100 haben die meisten Teiler?',
        answer: `${maxTeilerZahlen.slice(0, -1).join(', ')} und ${maxTeilerZahlen[maxTeilerZahlen.length - 1]} haben je ${maxTeiler} Teiler, mehr erreicht keine Zahl unter 100. Bei 60 sind es ${sec(teiler60, 'list')?.formattedValue}.`,
      },
      {
        question: 'Ist 15 ein Teiler von 60?',
        answer: `Ja. 60 : 15 = 4 ohne Rest, 15 und 4 bilden also ein Teilerpaar von 60. In der Teilermenge von 60 steht die 15 an ${teiler15in60}. Stelle von ${teilerAnzahl(60)}. Ohne Division sieht man es an den Primfaktoren: 15 = 3 · 5, und sowohl die 3 als auch die 5 stecken in 60 = 2² · 3 · 5.`,
      },
      {
        question: 'Welche Zahlen haben genau drei Teiler?',
        answer: `Ausschließlich Quadrate von Primzahlen. Unter 100 sind das ${teilerDrei.slice(0, -1).join(', ')} und ${teilerDrei[teilerDrei.length - 1]}, danach folgen 121 und 169. Bei 121 lauten die drei Teiler ${teilerText(121)}: Die 11 ist mit sich selbst gepaart, das zweite Paar ist 1 · 121. Mit einem zweiten, anderen Primfaktor kämen sofort mindestens zwei Teiler hinzu.`,
      },
    ],
  },

  'pythagoras-rechner': {
    sections: [
      {
        title: 'Pythagoras im Alltag: drei Aufgaben mit Lösung',
        content: `${table(['Situation', 'gegeben', 'gesucht', 'Ergebnis'], [
          ['Leiter an der Wand', 'Leiter 4 m (Hypotenuse), Fußabstand 1 m', 'Höhe an der Wand', `${f(leiterHoehe, 2)} m`],
          ['Fernseher 55 Zoll, Format 16:9', 'Diagonale 55 · 2,54 cm = 139,7 cm', 'Breite und Höhe', `${f(tvBreite, 1)} cm × ${f(tvHoehe, 1)} cm`],
          ['Dachsparren ohne Überstand', 'halbe Hausbreite 4,5 m, Firsthöhe 2,8 m', 'Sparrenlänge', `${f(sparren, 2)} m`],
        ])}\n\nBeim Fernseher berechnet man zuerst die Diagonale des Seitenverhältnisses: √(16² + 9²) = ${f(tvDiagEinheiten, 3)}. Die echte Diagonale geteilt durch diesen Wert ergibt die Länge einer Einheit, die man mit 16 und mit 9 multipliziert.`,
      },
      {
        title: 'Typische Fehler in Klassenarbeiten',
        content: `- **Hypotenuse falsch zugeordnet:** c ist immer die Seite gegenüber dem rechten Winkel und die längste Seite. Wer bei der Leiter 4 m als Kathete einsetzt, erhält ${f(pyKatheteFalsch, 3)} m statt ${f(leiterHoehe, 3)} m.\n- **Wurzel aus der Summe aufgeteilt:** √(3² + 4²) = 5, nicht 3 + 4 = ${pyFalsch}.\n- **Plus statt minus:** Für eine Kathete wird subtrahiert, a = √(c² − b²).\n- **Gemischte Einheiten:** Alle Seiten vor dem Quadrieren in dieselbe Einheit bringen, also nicht 1,2 m mit 80 cm verrechnen.`,
      },
    ],
    faqs: [
      {
        question: 'Wie prüft man mit dem Zollstock, ob eine Ecke rechtwinklig ist?',
        answer: `Messen Sie von der Ecke 60 cm an der einen und 80 cm an der anderen Wand ab. Beträgt der Abstand zwischen beiden Markierungen genau ${f(zollstock, 0)} cm, ist der Winkel rechtwinklig. Weicht er ab, ist die Ecke spitzer (kürzer) oder stumpfer (länger).`,
      },
      {
        question: 'Passt ein Schrank beim Aufrichten unter die Zimmerdecke?',
        answer: `Entscheidend ist die Diagonale der Seitenansicht aus Höhe und Tiefe. Ein Schrank mit 2,10 m Höhe und 60 cm Tiefe braucht beim Aufrichten √(2,10² + 0,60²) = ${f(schrankDiag, 3)} m Platz. Bei einer Raumhöhe von 2,50 m passt er also.`,
      },
      {
        question: 'Wie lang ist die Diagonale eines Quadrats?',
        answer: `Seitenlänge mal √2. Bei 10 cm Seitenlänge ergibt der Rechner mit a = b = 10 eine Diagonale von ${f(quadratDiag, 3)} cm.`,
      },
    ],
    workedExamples: [
      {
        title: 'Beispiel Kathete: Wie hoch reicht eine 4-m-Leiter bei 1 m Fußabstand?',
        description: `a = √(4² − 1²) = √15 ≈ ${f(leiterHoehe, 3)} m.`,
        inputs: { target: 'a', sideB: 1, sideC: 4 },
        resultSummary: `a = ${f(leiterHoehe, 3)} m`,
      },
    ],
  },

  'perzentil-rechner': {
    sections: [
      {
        title: 'Warum Excel, Statistikprogramme und Lehrbücher unterschiedliche Perzentile liefern',
        content: `Für Perzentile gibt es mehrere gebräuchliche Definitionen. Dieser Rechner interpoliert linear über den Index (p/100) · (n − 1), wie Excel mit QUANTIL.INKL. Für die Beispielreihe 10, 25, 40, 55, 70, 85 ergeben sich je nach Verfahren verschiedene Werte:\n\n${table(['Perzentil', 'dieser Rechner (QUANTIL.INKL)', 'QUANTIL.EXKL', 'Rangmethode ohne Interpolation'], pzRows)}\n\nQUANTIL.EXKL rechnet mit dem Rang (p/100) · (n + 1) und kann bei nur sechs Werten kein 90. Perzentil bilden. Die Rangmethode nimmt den Wert an Position ⌈p/100 · n⌉ der sortierten Reihe. Vergleichen Sie Perzentile deshalb nur, wenn sie mit demselben Verfahren berechnet wurden.`,
      },
      {
        title: 'Quartile, Median und Dezile sind besondere Perzentile',
        content: `- P25 ist das untere Quartil (Q1), P50 der Median, P75 das obere Quartil (Q3).\n- P10, P20 … P90 heißen Dezile.\n- Der Abstand P75 − P25 ist der Interquartilsabstand. Für die Beispielreihe beträgt er ${f(pzEngine(75))} − ${f(pzEngine(25))} = ${f(pzIqr)}; in diesem Bereich liegt die mittlere Hälfte der Werte.`,
      },
      {
        title: 'Perzentile in Excel nachrechnen: Formeln und häufige Fehler',
        content: `Stehen die sechs Beispielwerte 10 bis 85 in den Zellen A1 bis A6, liefern diese Formeln dieselben Ergebnisse wie der Rechner:\n\n${table(['Formel', 'Ergebnis', 'Eingabe im Rechner'], pzExcelRows)}\n\n- **Anteil statt Prozentzahl:** Das zweite Argument von QUANTIL.INKL liegt zwischen 0 und 1. Mit =QUANTIL.INKL(A1:A6;90) meldet Excel #ZAHL!, gemeint ist 0,9. Im Rechner tragen Sie dagegen 90 ein.\n- **Rang statt Wert:** QUANTILSRANG.INKL beantwortet die umgekehrte Frage, welchen Rang ein vorhandener Wert hat. Das Ergebnis ${f(pzRang70, 3)} bedeutet: 70 ist das ${f(pzRang70 * 100, 0)}. Perzentil der Reihe. Ohne drittes Argument gibt Excel diesen Rang mit drei Nachkommastellen aus.\n- **Sortieren ist unnötig:** Excel und der Rechner ordnen die Werte selbst. Sie können Messwerte also in der Reihenfolge eintragen, in der sie angefallen sind.`,
      },
      {
        title: 'Praxisbeispiel: Ladezeiten einer Webseite mit Median und P90 auswerten',
        content: `Sechs Aufrufe derselben Seite dauerten ${PZ_LADE.map((x) => f(x, 1)).join('; ')} Sekunden. So werten Sie die Messreihe aus:\n\n- **Median (P = 50):** Index 0,5 · 5 = 2,5, also genau zwischen ${f(PZ_LADE[2], 1)} und ${f(PZ_LADE[3], 1)}. Ergebnis: **${f(pzLadeP50)} s**.\n- **90. Perzentil (P = 90):** Index 0,9 · 5 = 4,5, also genau zwischen ${f(PZ_LADE[4], 1)} und ${f(PZ_LADE[5], 1)}. Ergebnis: **${f(pzLadeP90)} s**.\n- **Mittelwert zum Vergleich:** ${f(pzLadeMittel)} s. ${pzLadeSchneller} der sechs Aufrufe waren schneller als dieser Durchschnitt, weil der eine Ausreißer mit ${f(PZ_LADE[5], 1)} s ihn nach oben zieht.\n\nDie typische Wartezeit beschreibt hier der Median, die langsamen Fälle das 90. Perzentil. Bei nur sechs Messungen hängt P90 allerdings fast vollständig am langsamsten Aufruf. Für eine belastbare Aussage über langsame Ladezeiten brauchen Sie deutlich mehr Messungen, die Sie dann mit QUANTIL.INKL in einer Tabellenkalkulation auswerten.`,
      },
    ],
    faqs: [
      {
        question: 'Was ist der Unterschied zwischen Prozent und Perzentil?',
        answer: 'Prozent beschreibt einen Anteil an einer Höchstpunktzahl, das Perzentil die Position innerhalb einer Gruppe. 80 % der Punkte in einem Test können je nach Gruppe das 50. oder das 95. Perzentil sein: entscheidend ist, wie die anderen abgeschnitten haben.',
      },
      {
        question: 'Wie verlässlich ist ein Perzentil bei wenigen Messwerten?',
        answer: `Bei kleinen Reihen hängen die oberen Perzentile stark an einzelnen Werten. Ändert man in der Beispielreihe nur den größten Wert von 85 auf 185, springt P90 von ${f(pzEngine(90))} auf ${f(pzAusreisser)}, während der Median gleich bleibt.`,
      },
      {
        question: 'Liegen beim 90. Perzentil wirklich 90 % der Werte darunter?',
        answer: `Bei wenigen Werten nur ungefähr. Durch die Interpolation liegt P90 = ${f(pzEngine(90))} zwischen zwei Messwerten; von den sechs Beispielwerten sind ${formatPercent(pzAnteilBis(90), 1)} kleiner oder gleich. Beim Median stimmt es genau (${formatPercent(pzAnteilBis(50), 1)} der Werte sind höchstens ${f(pzEngine(50))}), beim 10. Perzentil (${f(pzEngine(10))}) sind es ${formatPercent(pzAnteilBis(10), 1)}. Je mehr Messwerte Sie haben, desto näher kommt der tatsächliche Anteil an p heran.`,
      },
      {
        question: 'Wie berechne ich ein Perzentil von Hand, wenn ich mehr als sechs Werte habe?',
        answer: `Der Rechner hat sechs Eingabefelder, das Verfahren gilt aber für jede Anzahl. Sortieren Sie die n Werte aufsteigend und bestimmen Sie die Position 1 + p/100 · (n − 1). Bei 20 Werten und P90 ist das 1 + 0,9 · 19 = ${f(pzHandPos, 1)}: Das Perzentil liegt beim 18. Wert plus ${f(pzHandPos - Math.floor(pzHandPos), 1)} mal dem Abstand zum 19. Wert. Sind diese beiden 74 und 80 Punkte, ergibt sich 74 + 0,1 · 6 = ${f(pzHandWert, 1)}. QUANTIL.INKL in Excel kommt auf dasselbe Ergebnis.`,
      },
    ],
  },

  'standardabweichung-rechner': {
    sections: [
      {
        title: 'Rechenweg Schritt für Schritt an der Beispielreihe',
        content: `Für die sieben Werte ${sdVals.join(', ')} ist der Mittelwert ${f(sdMean)}. Dann werden die Abweichungen quadriert:\n\n${table(['xᵢ', 'xᵢ − x̄', '(xᵢ − x̄)²'], sdRows)}\n\n- Summe der Quadrate: ${f(sdSumSq)}\n- Stichprobenvarianz: ${f(sdSumSq)} : (7 − 1) = ${f(sdVarS, 4)}, Standardabweichung s = √${f(sdVarS, 4)} = **${f(sdS, 4)}**\n- Populationsvarianz: ${f(sdSumSq)} : 7 = ${f(sdSumSq / 7, 4)}, Standardabweichung σ = **${f(sdSigma, 4)}**`,
      },
      {
        title: 'Stichprobe (s) oder Grundgesamtheit (σ): welcher Wert passt?',
        content: `Der Rechner zeigt als Hauptergebnis s (Teilung durch n − 1) und darunter σ (Teilung durch n).\n\n- **σ** verwenden Sie, wenn die Daten die komplette Gruppe sind, über die Sie eine Aussage machen, etwa alle Noten genau einer Klasse.\n- **s** verwenden Sie, wenn die Werte eine Auswahl sind, von der Sie auf eine größere Gruppe schließen, etwa 50 befragte Kunden von vielen tausend.\n\nIn Excel entspricht s der Funktion STABW.S und σ der Funktion STABW.N. Je größer n, desto kleiner wird der Unterschied; bei den sieben Beispielwerten beträgt er ${f(sdS - sdSigma, 4)}.`,
      },
      {
        title: 'Praxisbeispiel: Zwei Klassenarbeiten mit gleichem Notenschnitt',
        content: `Zwei Klassen mit je zehn Schülerinnen und Schülern schreiben dieselbe Arbeit. Der Schnitt allein zeigt keinen Unterschied, die Standardabweichung schon:\n\n${table(['Klasse', 'Anzahl Noten 1 / 2 / 3 / 4 / 5', 'Notenschnitt', 'σ (ganze Klasse)', 's (zum Vergleich)'], sdKlassenRows)}\n\nSo gehen Sie vor:\n\n- Geben Sie die zehn Noten einer Klasse durch Semikolon getrennt ein, zum Beispiel ${SD_KLASSEN[0][1]}.\n- Lesen Sie σ ab, denn die Noten umfassen die komplette Klasse.\n- Vergleichen Sie: In Klasse B ist σ das ${f(sdKlassenFaktor, 1)}-Fache von Klasse A.\n\nIn Klasse A liegen alle Noten zwischen 2 und 4, die Leistungen sind also eng beieinander. In Klasse B gibt es gleichzeitig Einsen und Fünfen. Für die Lehrkraft heißt das: Einige brauchen Förderung, andere sind unterfordert, obwohl der Schnitt von ${formatNumber(sdKlassen[1].mean, 1, 1)} nach Mittelmaß aussieht.`,
      },
      {
        title: 'Standardabweichung in Excel: passende Funktionen und typische Fehler',
        content: `Stehen die sieben Beispielwerte in A1 bis A7, stimmen diese Formeln mit dem Rechner überein:\n\n${table(['Formel', 'Ergebnis', 'im Rechner'], sdExcelRows)}\n\n- **Fehlende Messung als 0 eingetragen:** Excel überspringt leere Zellen, eine 0 zählt dagegen als echter Wert. Hängen Sie an die Beispielreihe eine 0 an, sinkt der Mittelwert auf ${f(num(sdMitNull, 'mean'), 4)} und s steigt von ${f(sdS, 4)} auf ${f(sdMitNull.primary.value as number, 4)}. Lassen Sie fehlende Werte deshalb leer, auch hier im Rechner.\n- **Punkt statt Komma:** In deutschem Excel wird 2.01 als Datum (2. Januar) gespeichert und geht als große Seriennummer in die Rechnung ein. Prüfen Sie Messwerte mit Dezimalstellen, die als Text oder Datum importiert wurden, bevor Sie STABW.S anwenden. Dieser Rechner akzeptiert 2,01 und 2.01.\n- **Bereich zu groß markiert:** Überschriften und Einheiten als Text ignoriert Excel zwar, eine mitmarkierte Summenzeile unter den Messwerten zählt es aber als zusätzlichen, viel zu großen Wert.`,
      },
    ],
    faqs: [
      {
        question: `Wie interpretiert man eine Standardabweichung von ${f(sdS)} bei einem Mittelwert von ${f(sdMean)}?`,
        answer: `Der Bereich Mittelwert ± s reicht von ${f(sdMean - sdS)} bis ${f(sdMean + sdS)}. In der Beispielreihe liegen ${sdInnerhalb} der 7 Werte darin. Im Verhältnis zum Mittelwert beträgt die Streuung ${formatPercent((sdS / sdMean) * 100, 1)} (Variationskoeffizient), die Werte schwanken also mäßig.`,
      },
      {
        question: 'Kann die Standardabweichung null oder negativ sein?',
        answer: `Negativ nie, weil sie aus einer Summe von Quadraten entsteht. Null ist sie genau dann, wenn alle Werte gleich sind: Für 5; 5; 5; 5 liefert der Rechner s = ${f(sdKonstant, 0)}.`,
      },
      {
        question: 'Was ist der Unterschied zwischen Varianz und Standardabweichung?',
        answer: `Die Varianz ist das Quadrat der Standardabweichung und hat deshalb eine quadrierte Einheit. Messen Sie Längen in cm, steht die Varianz in cm² (hier ${f(sdVarS, 2)}), die Standardabweichung wieder in cm (${f(sdS, 2)}). Darum lässt sich s direkt mit den Messwerten vergleichen.`,
      },
      {
        question: 'Wie gebe ich das Ergebnis einer Messreihe mit Standardabweichung an?',
        answer: `Als Mittelwert ± s mit Einheit. Zehn Messungen der Schwingungsdauer eines Pendels (2,01; 1,98; 2,03; 2,00; 1,97; 2,02; 1,99; 2,04; 2,00; 1,96 s) ergeben im Rechner x̄ = ${formatNumber(num(sdPendel, 'mean'), 3, 3)} s und s = ${f(sdPendelS, 4)} s, gerundet also T = ${formatNumber(num(sdPendel, 'mean'), 3, 3)} s ± ${f(sdPendelS, 3)} s. Das s beschreibt, wie stark eine einzelne Messung schwankt. Wie genau der Mittelwert selbst ist, gibt der Standardfehler s/√n an: ${f(sdPendelS, 4)} / √10 = ${f(sdPendelFehler, 4)} s. Schreiben Sie dazu, welche der beiden Angaben gemeint ist.`,
      },
      {
        question: 'Ändert sich die Standardabweichung, wenn alle Werte gleich verschoben oder umgerechnet werden?',
        answer: `Eine Verschiebung ändert sie nicht: Bekommen alle sieben Beispielwerte 10 Punkte dazu, steigt der Mittelwert auf ${f(num(sdPlus10, 'mean'))}, s bleibt ${f(sdPlus10.primary.value as number, 4)}. Eine Multiplikation wirkt dagegen voll: Rechnen Sie die Werte von cm in mm um (mal 10), wird s zu ${f(sdMal10.primary.value as number, 4)} und die Varianz sogar zum Hundertfachen (${f(num(sdMal10, 'sampleVar'), 2)} statt ${f(sdVarS, 4)}).`,
      },
    ],
  },

  'wahrscheinlichkeit-wuerfel-muenze-rechner': {
    sections: [
      {
        title: 'Augensummen mit zwei Würfeln: alle Wahrscheinlichkeiten',
        content: `${table(['Augensumme', 'günstige Paare von 36', 'Wahrscheinlichkeit'], augensummen.map(([s, c]) => [s, c, `${c}/36 = ${formatPercent((c / 36) * 100, 2)}`]))}\n\nDie Verteilung ist symmetrisch um die 7. Eine 2 (Doppel-Eins) ist genauso selten wie eine 12 (Doppel-Sechs), eine 6 genauso häufig wie eine 8.`,
      },
      {
        title: 'Mindestens eine 6 bei mehreren Würfeln',
        content: `So entwickeln sich die Chancen mit der Zahl der Würfel; die letzte Spalte zeigt zum Vergleich, wie wahrscheinlich es ist, mit einer Münze genauso oft hintereinander Kopf zu werfen:\n\n${table(['Würfel', 'mindestens eine 6', 'keine 6', 'n-mal Kopf in Folge'], wRows)}\n\nAb vier Würfen ist die Chance auf mindestens eine 6 größer als 50 % (${formatPercent(p4Wuerfe, 2)}). Wer die Einzelchancen einfach addiert (4 · 1/6 = 66,7 %), überschätzt sie deutlich; bei sieben Würfen käme man so sogar über 100 %.`,
      },
      {
        title: 'Genau k-mal Kopf bei 6 Münzwürfen – und genau k Sechsen bei 6 Würfeln',
        content: `Der Rechner oben beantwortet „mindestens eine 6“ und „jedes Mal Kopf“. Für eine bestimmte Trefferzahl k brauchen Sie die Binomialformel P(X = k) = (n über k) · p^k · (1 − p)^(n − k). Bei der Münze ist p = 1/2, beim Würfel für „eine 6“ p = 1/6:\n\n${table(['k', 'Folgen mit k-mal Kopf', 'Münze: genau k-mal Kopf', 'Münze: mindestens k-mal Kopf', 'Würfel: genau k Sechsen'], muenze6Rows)}\n\nBei der Münze ist die Verteilung symmetrisch: 3-mal Kopf ist mit ${muenze6k3} am wahrscheinlichsten, 2-mal und 4-mal Kopf sind gleich häufig. Beim Würfel liegt das Gewicht dagegen bei wenigen Sechsen, weil jeder einzelne Wurf nur mit 1/6 trifft.`,
      },
      {
        title: 'Typische Denkfehler bei Münzwurf-Aufgaben',
        content: `Drei Formulierungen klingen ähnlich, führen bei 6 Würfen aber zu ganz verschiedenen Ergebnissen:\n\n- **Genau oder mindestens?** „Genau 2-mal Kopf“ hat ${muenze6k2.primary.formattedValue}, „mindestens 2-mal Kopf“ dagegen ${muenze6k2Mind}. Lesen Sie die Aufgabe deshalb zuerst auf dieses eine Wort hin.\n- **Feste Reihenfolge oder beliebig?** Die Folge Kopf, Kopf, Zahl, Zahl, Zahl, Zahl ist nur eine der 64 Folgen und hat 1/64 = ${formatPercent((1 / 64) * 100, 2)}. Ohne vorgegebene Reihenfolge zählen alle 15 Anordnungen mit zweimal Kopf.\n- **„In Folge“ heißt nicht „irgendwo hintereinander“.** Die Spalte „n-mal Kopf in Folge“ im Rechner bedeutet: jeder der n Würfe zeigt Kopf. Dass irgendwo in 6 Würfen zweimal Kopf direkt aufeinander folgt, ist viel wahrscheinlicher: Das trifft auf ${folgenMitKK} der 64 Folgen zu, also ${formatPercent((folgenMitKK / 64) * 100, 2)}.\n\nIm Zweifel hilft es, bei kleinen Wurfzahlen alle 2ⁿ Folgen aufzuschreiben und die passenden abzuzählen.`,
      },
    ],
    faqs: [
      {
        question: 'Wie wahrscheinlich ist ein Pasch mit zwei Würfeln?',
        answer: `Es gibt 6 Pasch-Kombinationen (1-1 bis 6-6) unter 36 möglichen Paaren, also 6/36 = 1/6 = ${formatPercent(pasch, 2)}. Ein bestimmter Pasch wie die Doppel-Sechs hat nur 1/36 = ${formatPercent((1 / 36) * 100, 2)}.`,
      },
      {
        question: 'Wie wahrscheinlich sind fünf gleiche Augen mit fünf Würfeln in einem Wurf?',
        answer: `Der erste Würfel ist beliebig, die anderen vier müssen passen: 6 günstige von 6⁵ = 7.776 Ergebnissen, also 1/1.296 = ${formatPercent(kniffel, 4)}.`,
      },
      {
        question: 'Wie oft muss man würfeln, um mit 90 % Sicherheit eine 6 zu bekommen?',
        answer: `${wuerfeFuer90}-mal. Nach ${wuerfeFuer90 - 1} Würfen liegt die Chance erst bei ${formatPercent(pVor90, 2)}, nach ${wuerfeFuer90} Würfen bei ${formatPercent(pBei90, 2)}. Rechnung: 1 − (5/6)ⁿ ≥ 0,9.`,
      },
      {
        question: 'Wie wahrscheinlich ist es, bei 6 Münzwürfen genau 2-mal Kopf zu werfen?',
        answer: `${muenze6k2.primary.formattedValue}. Von den 2⁶ = 64 möglichen Kopf-Zahl-Folgen enthalten genau (6 über 2) = 15 zweimal Kopf, also P = 15/64. Rechnung nach der Binomialformel: 15 · 0,5² · 0,5⁴ = 15 · 0,015625 = 0,234375. Ist „höchstens 2-mal Kopf“ gemeint, sind es (1 + 6 + 15)/64 = ${muenze6k2Hoechst}; für „mindestens 2-mal“ ${muenze6k2Mind}.`,
      },
      {
        question: 'Wie wahrscheinlich ist bei 10 Münzwürfen genau fünfmal Kopf?',
        answer: `Nur ${muenzeHalbRows[0][2]}, also in rund einem von vier Durchgängen, obwohl 5 der häufigste Einzelwert ist. Je mehr Würfe, desto seltener trifft man die Hälfte exakt:\n\n${table(['Würfe', 'genau so oft Kopf', 'Wahrscheinlichkeit'], muenzeHalbRows)}\n\nDer Anteil von Kopf rückt mit wachsender Wurfzahl zwar immer näher an 50 %, die genaue Trefferzahl verteilt sich aber auf immer mehr mögliche Werte.`,
      },
    ],
  },

  'ohmsches-gesetz-rechner': {
    sections: [
      {
        title: 'Strom und Widerstand typischer Geräte an 230 V',
        content: `Aus der Leistung auf dem Typenschild folgt der Strom I = P : U, daraus der Widerstand im Betrieb:\n\n${table(['Leistung', 'Strom', 'Widerstand', 'Kontrolle P = U · I'], ohmRows)}\n\n3.680 W entsprechen genau 16 A, dem Nennstrom üblicher Haushaltssicherungen. Der Widerstand ist ein rechnerischer Wert im Betrieb. Heizdrähte haben kalt deutlich weniger Widerstand, beim Einschalten fließt daher kurz mehr Strom.`,
      },
      {
        title: 'Vorwiderstand für eine LED berechnen',
        content: `Am Widerstand muss die Differenz aus Versorgungsspannung und LED-Spannung abfallen. Typische Durchlassspannungen liegen bei etwa 2 V (rot) und etwa 3 V (weiß, blau); maßgeblich ist das Datenblatt.\n\n- Rote LED an 5 V mit 20 mA: R = (5 V − 2 V) : 0,02 A = **${f(ledRot.primary.value as number, 0)} Ω**, Verlustleistung im Widerstand ${f(num(ledRot, 'power'), 2)} W.\n- Weiße LED an 12 V mit 20 mA: R = 9 V : 0,02 A = ${f(ledWeiss.primary.value as number, 0)} Ω. Diesen Wert gibt es nicht als Normwert, man nimmt den nächstgrößeren E12-Wert 470 Ω. Der Strom sinkt dann auf ${f((ledWeiss470.primary.value as number) * 1000, 1)} mA.\n\nIm Rechner: gesuchte Größe Widerstand, als Spannung die Differenz und als Strom den LED-Strom in Ampere eingeben.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viel Leistung darf an einem 16-A-Stromkreis mit 230 V hängen?',
        answer: `Rechnerisch P = 230 V · 16 A = ${f(num(sicherung, 'power'), 0)} W. Alle gleichzeitig betriebenen Geräte an diesem Stromkreis zusammen sollten diesen Wert nicht überschreiten, sonst kann die Sicherung auslösen.`,
      },
      {
        question: 'Was passiert, wenn sich die Spannung bei gleichem Widerstand verdoppelt?',
        answer: `Der Strom verdoppelt sich, die Leistung vervierfacht sich. Bei 46 Ω fließen an 115 V ${f(halbeSpannung.primary.value as number, 1)} A (${f(num(halbeSpannung, 'power'), 1)} W), an 230 V ${f(volleSpannung.primary.value as number, 1)} A (${f(num(volleSpannung, 'power'), 0)} W).`,
      },
      {
        question: 'Gilt das Ohmsche Gesetz für jedes Bauteil?',
        answer: 'Nein. Es gilt nur, solange der Widerstand konstant ist, also für Metalldrähte und Widerstände bei gleichbleibender Temperatur. LEDs und Dioden leiten erst ab ihrer Durchlassspannung und haben keinen festen Widerstand. Glühlampen ändern ihren Widerstand mit der Temperatur stark.',
      },
    ],
  },

  prozentrechner: {
    sections: [
      {
        title: 'Prozentsätze als Bruch: Kopfrechnen am Beispiel 240 €',
        content: `Viele gängige Prozentsätze sind einfache Brüche. Statt mit Kommazahlen zu multiplizieren, teilen Sie dann nur durch eine kleine Zahl. Die Beträge in der Tabelle hat der Modus „Prozentwert“ für einen Grundwert von 240 € berechnet:\n\n${table(['Prozentsatz', 'als Bruch', 'von 240 €'], prozentRows)}\n\nBesonders praktisch sind 12,5 % = 1/8 und 33⅓ % = 1/3: 12,5 % von 240 € sind 240 / 8 = ${f(pVon(12.5, 240))} €. Krumme Sätze setzen Sie aus diesen Bausteinen zusammen. 17,5 % sind 10 % + 5 % + 2,5 %, also ${f(p175Teile[0])} € + ${f(p175Teile[1])} € + ${f(p175Teile[2])} € = ${f(p175)} €.`,
      },
    ],
    faqs: [
      {
        question: 'Ergeben 20 % und danach 10 % Rabatt zusammen 30 % Rabatt?',
        answer: `Nein, nur ${f(rabattGesamt)} %. Der zweite Rabatt bezieht sich auf den bereits reduzierten Preis: Aus 100 € werden nach 20 % Rabatt ${f(rabatt1)} €, davon gehen noch einmal 10 % ab, es bleiben ${f(rabatt2)} €. Im Rechner nehmen Sie dafür zweimal den Modus „Wert um p % verringern“ und setzen das erste Ergebnis als neuen Grundwert ein. Die Reihenfolge der Rabatte spielt dabei keine Rolle.`,
      },
    ],
  },

  dreieckrechner: {
    sections: [
      {
        title: 'Gleichseitige Dreiecke: Werte für typische Seitenlängen',
        content: `Bei einem gleichseitigen Dreieck sind alle drei Seiten gleich lang und alle Winkel 60°. Höhe und Fläche hängen dann nur noch von der Seitenlänge a ab: h = a · √3 / 2 ≈ 0,866 · a und A = √3 / 4 · a² ≈ 0,433 · a². Die Werte unten stammen aus dem Modus „Drei Seiten“ mit a = b = c:\n\n${table(['Seite a', 'Höhe', 'Fläche', 'Inkreisradius', 'Umkreisradius'], dreieckRows)}\n\nZwei Dinge fallen auf: Verdoppelt sich die Seite, vervierfacht sich die Fläche. Und der Umkreisradius ist genau ${f(gsVerhaeltnis, 0)}-mal so groß wie der Inkreisradius, weil beide Kreise ihren Mittelpunkt im Schwerpunkt haben und dieser die Höhe im Verhältnis 2 : 1 teilt.`,
      },
    ],
    faqs: [
      {
        question: 'Wie berechnet man die Fläche eines gleichseitigen Dreiecks?',
        answer: `Mit A = √3 / 4 · a². Bei einer Seitenlänge von 6 cm ergibt das ${f(gs6.primary.value as number)} cm², die Höhe beträgt ${f(num(gs6, 'ha'))} cm. Im Rechner wählen Sie „Drei Seiten“ und tragen dreimal 6 ein, dann sehen Sie zusätzlich Umfang (${f(num(gs6, 'perimeter'), 0)} cm) und die Radien.`,
      },
    ],
  },

  'quadratwurzel-rechner': {
    sections: [
      {
        title: 'Wurzeltabelle: Quadratwurzeln von 1 bis 20',
        content: `Die Werte sind mit dem Rechner (n = 2) ermittelt und auf vier Nachkommastellen gerundet. In der dritten Spalte steht die vereinfachte Form, wenn sich ein Quadratfaktor herausziehen lässt:\n\n${table(['Zahl', 'Quadratwurzel', 'Vereinfacht'], wurzelRows)}\n\nZahlen wie 2, 3, 5, 6 oder 7 enthalten keinen Quadratfaktor, ihre Wurzel lässt sich nicht weiter vereinfachen. Mit √2 ≈ 1,4142, √3 ≈ 1,7321 und √5 ≈ 2,2361 im Kopf lassen sich viele andere Wurzeln schnell abschätzen, etwa √12 = 2 · √3.`,
      },
    ],
    faqs: [
      {
        question: 'Darf man Wurzeln addieren, zum Beispiel √9 + √16 = √25?',
        answer: `Nein, das ist einer der häufigsten Fehler. √9 + √16 = ${f(w9, 0)} + ${f(w16, 0)} = ${f(w9 + w16, 0)}, aber √25 = ${f(w25, 0)}. Für Summen gibt es keine Wurzelregel. Beim Multiplizieren und Dividieren dürfen Sie Wurzeln dagegen zusammenfassen: √2 · √8 = √16 = ${f(w2mal8, 0)}, und √50 / √2 = √25 = ${f(w25, 0)}.`,
      },
    ],
  },

  'pq-formel-rechner': {
    sections: [
      {
        title: 'Sonderfälle und der häufigste Vorzeichenfehler',
        content: `Fehlt in der Gleichung ein Glied, geht es ohne pq-Formel schneller. Der Rechner liefert trotzdem dieselben Lösungen:\n\n- **q = 0**, etwa x² + 4x = 0: x ausklammern, x · (x + 4) = 0. Ein Produkt ist null, wenn ein Faktor null ist. Rechner: ${pqText(pqQ0)}.\n- **p = 0**, etwa x² − 9 = 0: nach x² umstellen, x² = 9, also x = ±3. Rechner: ${pqText(pqP0)}.\n- **p = 0 und q > 0**, etwa x² + 9 = 0: x² = −9 hat keine reelle Lösung. Rechner: ${pqText(pqP0neg)}.\n\nDer häufigste Fehler ist das Vorzeichen vor p/2. Bei x² − 6x + 5 = 0 ist p = −6, also −p/2 = +3, und die Lösungen sind ${pqText(pqRichtig)}. Wer das Minus vergisst und mit p = 6 rechnet, bekommt ${pqText(pqFalsch)}. Die Probe mit Vieta deckt den Fehler sofort auf: Die Summe der Lösungen muss −p = 6 ergeben.`,
      },
    ],
    faqs: [
      {
        question: 'Wie bestimme ich den Scheitelpunkt der Parabel aus p und q?',
        answer: `Der Scheitelpunkt der Normalparabel y = x² + px + q liegt bei S(−p/2 | q − (p/2)²). Die x-Koordinate ist also genau die Mitte zwischen den beiden Nullstellen. Für x² − 2x − 8 liefert der Rechner ${minus(String(sec(pqScheitel, 'vertex')?.formattedValue))}: Die Nullstellen 4 und −2 liegen symmetrisch um x = 1.`,
      },
    ],
  },

  'dezimal-in-bruch-rechner': {
    sections: [
      {
        title: 'Häufige Dezimalzahlen als Bruch',
        content: `Diese Werte begegnen Ihnen beim Backen, Messen und in Prozentangaben besonders oft. Alle Brüche sind mit dem Rechner ermittelt und vollständig gekürzt:\n\n${table(['Dezimalzahl', 'Bruch', 'Prozent'], dezRows)}\n\nAuffällig sind die Achtel: 0,125, 0,375, 0,625 und 0,875 haben drei Nachkommastellen, weil 8 = 2 · 2 · 2 ist. Bei den Dritteln und Sechsteln entsteht immer eine Periode. 0,(1) ist genau ein Neuntel, entsprechend ist 0,(2) = 2/9 und so weiter.`,
      },
    ],
    faqs: [
      {
        question: 'Wie wandelt man einen Prozentsatz in einen Bruch um?',
        answer: `Teilen Sie den Prozentsatz durch 100 und wandeln Sie die Dezimalzahl um. 35 % = 0,35 = ${String(dez35.primary.formattedValue)}, 12,5 % = 0,125 = ${String(dez125.primary.formattedValue)}, und 3,75 % = 0,0375 = ${String(dez0375.primary.formattedValue)}. Im Rechner geben Sie dafür die Dezimalzahl ein, also 0,35 statt 35 %.`,
      },
    ],
  },
};
