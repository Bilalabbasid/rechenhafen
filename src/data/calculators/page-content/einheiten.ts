import { CalculationResult } from '@/types/calculator';
import { formatNumber } from '@/lib/formatters';
import { EXTRA_EINHEITEN_KOCHEN } from '../extra/einheitenKochen';
import { calculateLengthConversion, calculateTemperatureConversion } from '@/lib/calculators/einheiten';
import { PageContentMap } from './types';

// ---------------------------------------------------------------------------
// Alle Zahlen in Tabellen und Antworten kommen aus der calculate-Funktion des
// jeweiligen Rechners (einheitenKochen.ts) und werden beim Laden berechnet.
// ---------------------------------------------------------------------------

type Engine = (inputs: Record<string, any>) => CalculationResult;

function engine(slug: string): Engine {
  const def = EXTRA_EINHEITEN_KOCHEN.find((c) => c.slug === slug);
  if (!def) throw new Error(`page-content/einheiten: Rechner "${slug}" nicht gefunden`);
  return (inputs) => def.calculate(inputs);
}

/** Numeric value of a secondary result by id. */
function val(r: CalculationResult, id: string): number {
  if (r.primary.id === id) return Number(r.primary.value);
  const item = r.secondary?.find((s) => s.id === id);
  if (!item) throw new Error(`page-content/einheiten: Ergebnis "${id}" fehlt`);
  return Number(item.value);
}

/** Formatted (display) value of a secondary result by id. */
function shown(r: CalculationResult, id: string): string {
  if (r.primary.id === id) return String(r.primary.formattedValue ?? r.primary.value);
  const item = r.secondary?.find((s) => s.id === id);
  if (!item) throw new Error(`page-content/einheiten: Ergebnis "${id}" fehlt`);
  return String(item.formattedValue ?? item.value);
}

const n = (v: number, digits = 2) => formatNumber(v, digits);

function table(head: string[], rows: string[][]): string {
  return [
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Volumen
// ---------------------------------------------------------------------------
const volumen = engine('volumen-umrechner');
const volRows: Array<[string, number, string]> = [
  ['Schnapsglas (2 cl)', 0.02, 'l'],
  ['Getränkedose', 0.33, 'l'],
  ['Gießkanne', 10, 'l'],
  ['Stahlfass', 200, 'l'],
  ['IBC-Container', 1000, 'l'],
  ['Wasserzähler-Anzeige', 1, 'm3'],
];
const volTable = table(
  ['Behälter / Menge', 'Liter', 'Milliliter = cm³', 'Kubikmeter'],
  volRows.map(([label, v, unit]) => {
    const r = volumen({ inputValue: v, inputUnit: unit });
    return [label, n(val(r, 'liters'), 3), n(val(r, 'ml'), 0), n(val(r, 'm3'), 5)];
  })
);
const volWater = volumen({ inputValue: 45, inputUnit: 'm3' });
const volHubraum = volumen({ inputValue: 1598, inputUnit: 'ml' });
const volUkGal = volumen({ inputValue: 1, inputUnit: 'ukgal' });
const volPool = volumen({ inputValue: 4 * 3 * 1.2, inputUnit: 'm3' });
const volCan = volumen({ inputValue: 12, inputUnit: 'floz' });
const vol1200ml = volumen({ inputValue: 1200, inputUnit: 'ml' });
const vol4l = volumen({ inputValue: 4, inputUnit: 'l' });
const vol1450l = volumen({ inputValue: 1450, inputUnit: 'l' });
const volSuchRows: Array<[string, number, string]> = [
  ['1.200 ml', 1200, 'ml'],
  ['750 ml', 750, 'ml'],
  ['4 l (Hubraum)', 4, 'l'],
  ['1.450 l', 1450, 'l'],
  ['0,25 m³', 0.25, 'm3'],
];
const volSuchTable = table(
  ['Ausgangswert', 'Liter', 'Milliliter (= cm³)', 'Kubikmeter'],
  volSuchRows.map(([label, v, unit]) => {
    const r = volumen({ inputValue: v, inputUnit: unit });
    return [label, n(val(r, 'liters'), 3), n(val(r, 'ml'), 0), n(val(r, 'm3'), 6)];
  })
);

// ---------------------------------------------------------------------------
// Energie
// ---------------------------------------------------------------------------
const energie = engine('energie-arbeit-umrechner');
const enRows: Array<[string, number, string]> = [
  ['1 kWh', 1, 'kwh'],
  ['10 kWh', 10, 'kwh'],
  ['100 kWh', 100, 'kwh'],
  ['1.000 kWh', 1000, 'kwh'],
  ['1 MJ', 1, 'mj'],
  ['1.000 kcal', 1000, 'kcal'],
  ['10.000 BTU', 10000, 'btu'],
];
const enTable = table(
  ['Ausgangswert', 'kWh', 'MJ', 'kcal', 'BTU'],
  enRows.map(([label, v, unit]) => {
    const r = energie({ inputValue: v, inputUnit: unit });
    return [label, n(val(r, 'kwh'), 3), n(val(r, 'mj'), 2), n(val(r, 'kcal'), 0), n(val(r, 'btu'), 0)];
  })
);
const enHeater = energie({ inputValue: 2 * 3, inputUnit: 'kwh' });
const enAc9000 = energie({ inputValue: 9000, inputUnit: 'btu' });
const enAc12000 = energie({ inputValue: 12000, inputUnit: 'btu' });
const enGasKwh = 1000 * 0.95 * 11;
const enGas = energie({ inputValue: enGasKwh, inputUnit: 'kwh' });
const enMj = energie({ inputValue: 1, inputUnit: 'mj' });
const enKwh = energie({ inputValue: 1, inputUnit: 'kwh' });
// Wasser erwärmen: 1 kcal erwärmt 1 kg (≈ 1 Liter) Wasser um etwa 1 K.
const enWaterRows: Array<[string, number, number, number]> = [
  ['Wasserkocher, 1 Liter', 1, 15, 100],
  ['Duschen, 40 Liter', 40, 10, 38],
  ['Vollbad, 150 Liter', 150, 10, 40],
  ['Warmwasserspeicher, 200 Liter', 200, 10, 60],
];
const enWaterTable = table(
  ['Wassermenge', 'Erwärmung', 'kcal', 'kWh', 'MJ'],
  enWaterRows.map(([label, liters, from, to]) => {
    const r = energie({ inputValue: liters * (to - from), inputUnit: 'kcal' });
    return [label, `${n(from, 0)} → ${n(to, 0)} °C`, n(val(r, 'kcal'), 0), n(val(r, 'kwh'), 3), n(val(r, 'mj'), 2)];
  })
);
const enBath = energie({ inputValue: 150 * 30, inputUnit: 'kcal' });
const EN_PRICE_EXAMPLE = 0.35; // €/kWh, nur Rechenbeispiel
const enLift = energie({ inputValue: 50 * 9.81 * 3, inputUnit: 'j' });
const enUsCal = energie({ inputValue: 250, inputUnit: 'kcal' });

// ---------------------------------------------------------------------------
// Fläche
// ---------------------------------------------------------------------------
const flaeche = engine('flaeche-umrechner');
const flRows: Array<[string, number, string]> = [
  ['100 m²', 100, 'm2'],
  ['500 m²', 500, 'm2'],
  ['1.000 m²', 1000, 'm2'],
  ['1 Hektar', 1, 'ha'],
  ['1 Acre', 1, 'acre'],
  ['1.000 sq ft', 1000, 'sqft'],
  ['1 km²', 1, 'km2'],
];
const flTable = table(
  ['Fläche', 'm²', 'Ar', 'Hektar', 'Acres'],
  flRows.map(([label, v, unit]) => {
    const r = flaeche({ inputValue: v, inputUnit: unit });
    return [label, n(val(r, 'm2'), 2), n(val(r, 'a'), 2), n(val(r, 'ha'), 4), n(val(r, 'acre'), 3)];
  })
);
const flSqft1500 = flaeche({ inputValue: 1500, inputUnit: 'sqft' });
const flSqft1000 = flaeche({ inputValue: 1000, inputUnit: 'sqft' });
const flHa = flaeche({ inputValue: 1, inputUnit: 'ha' });
const flKm2 = flaeche({ inputValue: 1, inputUnit: 'km2' });
// Historische, regional verschiedene Morgen (Wikipedia/GenWiki „Morgen“; Baden: 1 Morgen = 36 Ar).
const flMorgenRows: Array<[string, number]> = [
  ['Metrischer Morgen (Viertelhektar, ab 1869)', 2500],
  ['Preußischer (Magdeburger) Morgen', 2553.22],
  ['Württembergischer Morgen', 3152],
  ['Badischer Morgen', 3600],
];
const flMorgenTable = table(
  ['Morgen', 'm²', 'Ar', 'Hektar', 'Acres'],
  flMorgenRows.map(([label, m2]) => {
    const r = flaeche({ inputValue: m2, inputUnit: 'm2' });
    return [label, n(val(r, 'm2'), 2), n(val(r, 'a'), 2), n(val(r, 'ha'), 4), n(val(r, 'acre'), 3)];
  })
);
const flMorgen3Pr = flaeche({ inputValue: 3 * 2553.22, inputUnit: 'm2' });
const flMorgen3Bd = flaeche({ inputValue: 3 * 3600, inputUnit: 'm2' });
const flPlot = flaeche({ inputValue: 18 * 34, inputUnit: 'm2' });
const FL_LAND_PRICE_EXAMPLE = 250; // €/m², nur Rechenbeispiel
const flUs850 = flaeche({ inputValue: 850, inputUnit: 'sqft' });
const flSqft1 = flaeche({ inputValue: 1, inputUnit: 'sqft' });
const flFlat72Sqft = 72 / val(flSqft1, 'm2');
const fl1250 = flaeche({ inputValue: 1250, inputUnit: 'm2' });
const flAcreFt = flaeche({ inputValue: 660 * 66, inputUnit: 'sqft' });
const flAcreSide = Math.sqrt(val(flaeche({ inputValue: 1, inputUnit: 'acre' }), 'm2'));

// ---------------------------------------------------------------------------
// Strahlendosis
// ---------------------------------------------------------------------------
const strahlung = engine('radioaktivitaet-strahlendosis-rechner');
const HOURS_PER_YEAR = 24 * 365;
const doseRates = [0.05, 0.1, 0.15, 0.2, 0.5, 1];
const doseTable = table(
  ['Anzeige Messgerät', 'pro Tag', 'pro Jahr (8.760 h)', 'Jahresdosis in mSv'],
  doseRates.map((rate) => {
    const day = strahlung({ inputValue: rate * 24, inputUnit: 'usv' });
    const year = strahlung({ inputValue: rate * HOURS_PER_YEAR, inputUnit: 'usv' });
    return [`${n(rate, 2)} µSv/h`, `${n(val(day, 'usv'), 1)} µSv`, `${n(val(year, 'usv'), 0)} µSv`, n(val(year, 'msv'), 2)];
  })
);
const doseMrem = strahlung({ inputValue: 0.1, inputUnit: 'rem' });
const doseOneMrem = strahlung({ inputValue: 0.001, inputUnit: 'rem' });
const dose015 = strahlung({ inputValue: 0.15 * HOURS_PER_YEAR, inputUnit: 'usv' });
const doseLimit = strahlung({ inputValue: 1, inputUnit: 'msv' });

// ---------------------------------------------------------------------------
// Druck
// ---------------------------------------------------------------------------
const druck = engine('druck-umrechner');
const tyreBar = [1.8, 2.0, 2.2, 2.4, 2.5, 2.7, 3.0, 3.5, 4.5, 6.0, 8.0];
const druckTable = table(
  ['bar (Überdruck)', 'PSI', 'kPa'],
  tyreBar.map((b) => {
    const r = druck({ inputValue: b, inputUnit: 'bar' });
    return [n(b, 1), n(val(r, 'psi'), 1), n(val(r, 'hpa') / 10, 0)];
  })
);
const psiList = [30, 35, 40, 50, 65, 100]
  .map((p) => `- ${p} PSI = ${n(druck({ inputValue: p, inputUnit: 'psi' }).primary.value as number, 2)} bar`)
  .join('\n');
const druck25 = druck({ inputValue: 2.5, inputUnit: 'bar' });
const druckAtm = druck({ inputValue: 1013.25, inputUnit: 'hpa' });
const druckWetter = druck({ inputValue: 1013, inputUnit: 'hpa' });
const druckAbs = 2.5 + Number(druckAtm.primary.value);
const druckAlltagRows: Array<[string, number, 'hpa' | 'bar']> = [
  ['Luftdruck an einem Tiefdrucktag', 985, 'hpa'],
  ['Luftdruck an einem Hochdrucktag', 1035, 'hpa'],
  ['Wasserleitung im Haus', 4, 'bar'],
  ['Druckluft in der Werkstatt', 8, 'bar'],
  ['Hochdruckreiniger', 130, 'bar'],
  ['Hydraulikzylinder', 200, 'bar'],
];
const druckAlltagTable = table(
  ['Anwendung (Beispielwert)', 'Ausgangswert', 'bar', 'PSI', 'hPa = mbar', 'MPa'],
  druckAlltagRows.map(([label, v, unit]) => {
    const r = druck({ inputValue: v, inputUnit: unit });
    return [label, `${n(v, 0)} ${unit === 'hpa' ? 'hPa' : 'bar'}`, n(val(r, 'bar'), 3), n(val(r, 'psi'), 1), n(val(r, 'hpa'), 0), n(val(r, 'mpa'), 4)];
  })
);
const druckPaFalsch = druck({ inputValue: 1013, inputUnit: 'pa' });
const druckPsiGrob = 2.5 * 14;
const druckPsiGrobBar = druck({ inputValue: druckPsiGrob, inputUnit: 'psi' });
const druckKpa230 = druck({ inputValue: 230 * 10, inputUnit: 'hpa' });
const druckMpa25 = druck({ inputValue: 25, inputUnit: 'mpa' });
const druckMpa1 = druck({ inputValue: 1, inputUnit: 'mpa' });

// ---------------------------------------------------------------------------
// Drehzahl / Umfangsgeschwindigkeit
// ---------------------------------------------------------------------------
const drehzahl = engine('drehzahl-umfangsgeschwindigkeit-rechner');
const DISC_LIMIT_MS = 80;
const rpmFor = (dMm: number, targetMs: number) => targetMs / val(drehzahl({ diameterMm: dMm, rpm: 1 }), 'vms');
const toolRows: Array<[string, number, number]> = [
  ['Trennscheibe 115 mm', 115, 11000],
  ['Trennscheibe 150 mm', 150, 9000],
  ['Trennscheibe 180 mm', 180, 8000],
  ['Kreissägeblatt 190 mm', 190, 5000],
  ['Kreissägeblatt 254 mm', 254, 4000],
  ['Fahrradlaufrad 700 mm', 700, 300],
];
const toolTable = table(
  ['Teil', 'Drehzahl', 'm/s am Rand', 'km/h am Rand', 'Grenze bei 80 m/s'],
  toolRows.map(([label, d, rpm]) => {
    const r = drehzahl({ diameterMm: d, rpm });
    const limit = label.startsWith('Trennscheibe') ? `${n(rpmFor(d, DISC_LIMIT_MS), 0)} U/min` : '–';
    return [label, `${n(rpm, 0)} U/min`, n(val(r, 'vms'), 1), n(val(r, 'vkmh'), 0), limit];
  })
);
const wrongDisc = drehzahl({ diameterMm: 230, rpm: 11000 });
const bikeRpm25 = 25 / val(drehzahl({ diameterMm: 700, rpm: 1 }), 'vkmh');
const small230 = drehzahl({ diameterMm: 115, rpm: 6600 });
const big230 = drehzahl({ diameterMm: 230, rpm: 6600 });
const drillVc = [10, 25, 50, 100];
const drillDia = [3, 5, 6, 8, 10, 13];
const rpmForVc = (dMm: number, vcMMin: number) => vcMMin / val(drehzahl({ diameterMm: dMm, rpm: 1 }), 'vc');
const drillTable = table(
  ['Bohrer-Ø', ...drillVc.map((v) => `v_c = ${v} m/min`)],
  drillDia.map((d) => [`${n(d, 0)} mm`, ...drillVc.map((v) => `${n(rpmForVc(d, v), 0)} U/min`)])
);
const drill8 = rpmForVc(8, 25);
const drill8Check = drehzahl({ diameterMm: 8, rpm: 900 });
const disc125 = drehzahl({ diameterMm: 125, rpm: 11000 });
const disc125Radius = drehzahl({ diameterMm: 62.5, rpm: 11000 });
const disc125Worn = drehzahl({ diameterMm: 90, rpm: 11000 });
const saw10Inch = drehzahl({ diameterMm: 254, rpm: 4000 });
const saw10Wrong = drehzahl({ diameterMm: 10, rpm: 4000 });
const omega3000 = drehzahl({ diameterMm: 100, rpm: 3000 });

// ---------------------------------------------------------------------------
// Dezibel
// ---------------------------------------------------------------------------
const dezibel = engine('dezibel-schalldruck-umrechner');
const ref60 = val(dezibel({ dbValue: 60 }), 'perceived');
const dbTable = table(
  ['Pegel', 'Schalldruck', 'empfunden ggü. 60 dB', 'Schallenergie ggü. 60 dB'],
  [30, 40, 50, 60, 70, 80, 85, 90, 100, 110, 120].map((db) => {
    const r = dezibel({ dbValue: db });
    const perceived = val(r, 'perceived') / ref60;
    const energy = val(r, 'energy') / val(dezibel({ dbValue: 60 }), 'energy');
    return [
      `${db} dB`,
      `${n(val(r, 'pressure'), val(r, 'pressure') < 0.01 ? 5 : 3)} Pa`,
      perceived < 1 ? `${n(perceived, 3)}-fach` : `${n(perceived, 0)}-fach`,
      energy < 1 ? `${n(energy, 4)}-fach` : `${n(energy, 0)}-fach`,
    ];
  })
);
const db94 = dezibel({ dbValue: 94 });
const distRatio = val(dezibel({ dbValue: 74 }), 'pressure') / val(dezibel({ dbValue: 80 }), 'pressure');
const sum60plus50 = 10 * Math.log10(Math.pow(10, 6) + Math.pow(10, 5));
// Tages-Lärmexpositionspegel (LärmVibrationsArbSchV): energiegleiche Mittelung über 8 h.
const dbEnergy = (db: number) => val(dezibel({ dbValue: db }), 'energy');
const lexHours = (db: number, limit: number) => (8 * dbEnergy(limit)) / dbEnergy(db);
const lexTime = (h: number) =>
  h > 24 ? 'mehr als 24 h' : h >= 1 ? `${n(h, 1)} h` : h * 60 >= 1 ? `${n(h * 60, 0)} min` : `${n(h * 3600, 0)} s`;
const lexTable = table(
  ['Pegel am Ohr', 'Tageswert 80 dB(A) erreicht nach', 'Tageswert 85 dB(A) erreicht nach'],
  [80, 83, 85, 88, 91, 94, 97, 100, 105, 110].map((db) => [`${db} dB(A)`, lexTime(lexHours(db, 80)), lexTime(lexHours(db, 85))])
);
// Schallleistung → Schalldruck für eine Quelle über hartem Boden (Halbraum): L_p = L_W − 10·log10(2π·r²)
const LWA_MOWER = 96;
const lpAt = (lw: number, r: number) => lw - 10 * Math.log10(2 * Math.PI * r * r);
const mower1 = lpAt(LWA_MOWER, 1);
const mower10 = lpAt(LWA_MOWER, 10);
const mowerP = val(dezibel({ dbValue: mower1 }), 'pressure');
const bgTotal = 65;
const bgOnly = 60;
const bgMachine = 10 * Math.log10(dbEnergy(bgTotal) - dbEnergy(bgOnly));
const quietNight = val(dezibel({ dbValue: 55 }), 'perceived') / val(dezibel({ dbValue: 40 }), 'perceived');

// ---------------------------------------------------------------------------
// Schuhgrößen (nur die Näherungsformeln des Rechners)
// ---------------------------------------------------------------------------
const schuhe = engine('schuhe-kleidergroessen-umrechner');
const shoeTable = table(
  ['EU', 'UK', 'US Herren', 'US Damen', 'Fußlänge'],
  [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47].map((eu) => {
    const men = schuhe({ euSize: eu, gender: 'men' });
    const women = schuhe({ euSize: eu, gender: 'women' });
    return [String(eu), n(val(men, 'ukSize'), 1), n(val(men, 'usSize'), 1), n(val(women, 'usSize'), 1), `${n(val(men, 'footCm'), 1)} cm`];
  })
);
/** Smallest EU size (0,5 steps) whose foot length from the engine reaches the measured length. */
function euForFoot(cm: number): number {
  for (let eu = 20; eu <= 52; eu += 0.5) {
    if (val(schuhe({ euSize: eu, gender: 'men' }), 'footCm') >= cm - 1e-9) return eu;
  }
  return NaN;
}
/** EU size (0,5 steps) at which the engine returns the given US size. */
function euForUs(us: number, gender: 'men' | 'women'): number {
  for (let eu = 20; eu <= 52; eu += 0.5) {
    if (Math.abs(Number(schuhe({ euSize: eu, gender }).primary.value) - us) < 1e-9) return eu;
  }
  return NaN;
}
const eu265 = euForFoot(26.5);
const eu245 = euForFoot(24.5);
const euUs8Men = euForUs(8, 'men');
const euUs8Women = euForUs(8, 'women');
/** Kinderschuhe: Innenlänge nach Pariser Stich (EU × 2/3 cm) neben der Fußlänge des Rechners. */
const kidShoeTable = table(
  ['EU', 'Innenlänge des Schuhs', 'Fußlänge laut Rechner'],
  [20, 22, 24, 26, 28, 30, 32, 34].map((eu) => [
    String(eu),
    `${n((eu * 2) / 3, 1)} cm`,
    `${n(val(schuhe({ euSize: eu, gender: 'men' }), 'footCm'), 1)} cm`,
  ])
);
const shoeAllowance = (42 * 2) / 3 - val(schuhe({ euSize: 42, gender: 'men' }), 'footCm');
const eu15 = euForFoot(15);
const halfSize = (x: number) => Math.round(x * 2) / 2;
const shopFoot = 25.5;
const shopEu = euForFoot(shopFoot);
const shopWomen = schuhe({ euSize: shopEu, gender: 'women' });
const shoe42 = schuhe({ euSize: 42, gender: 'men' });

// ---------------------------------------------------------------------------
// Datenrate / Downloadzeit
// ---------------------------------------------------------------------------
const download = engine('datenrate-bandbreite-umrechner');
const speeds = ['16', '50', '100', '250', '1000'];
const dlTable = table(
  ['Datei', 'DSL 16', 'VDSL 50', '100 Mbit/s', '250 Mbit/s', '1 Gbit/s'],
  [
    ['Update 5 GB', 5],
    ['Film 20 GB', 20],
    ['Spiel 50 GB', 50],
    ['Spiel 150 GB', 150],
  ].map(([label, gb]) => [
    String(label),
    ...speeds.map((s) => shown(download({ fileSizeGb: gb, bandwidthMbits: s, overheadLoss: 10 }), 'duration')),
  ])
);
const dlGig = download({ fileSizeGb: 1, bandwidthMbits: '1000', overheadLoss: 10 });
const dlGigRaw = download({ fileSizeGb: 1, bandwidthMbits: '1000', overheadLoss: 0 });
const dlSpeedtest = download({ fileSizeGb: 1, bandwidthMbits: '92', overheadLoss: 0 });
const dlBackup = download({ fileSizeGb: 1000, bandwidthMbits: '40', overheadLoss: 10 });
const dlBackupFast = download({ fileSizeGb: 1000, bandwidthMbits: '1000', overheadLoss: 10 });
const dlExample = download({ fileSizeGb: 100, bandwidthMbits: '1000', overheadLoss: 10 });

// ---------------------------------------------------------------------------
// Leistung
// ---------------------------------------------------------------------------
const leistung = engine('leistung-umrechner');
const psTable = table(
  ['PS', 'kW', 'hp', 'Watt'],
  [60, 75, 90, 110, 150, 190, 250, 300, 500].map((ps) => {
    const r = leistung({ inputValue: ps, inputUnit: 'ps' });
    return [n(ps, 0), n(val(r, 'kw'), 1), n(val(r, 'hp'), 1), n(val(r, 'watt'), 0)];
  })
);
const kwList = [51, 66, 85, 110, 147, 210]
  .map((kw) => `- ${kw} kW = ${n(val(leistung({ inputValue: kw, inputUnit: 'kw' }), 'ps'), 1)} PS`)
  .join('\n');
const hp300 = leistung({ inputValue: 300, inputUnit: 'hp' });
const hp100 = leistung({ inputValue: 100, inputUnit: 'hp' });
const kw100 = leistung({ inputValue: 100, inputUnit: 'kw' });
const watt2000 = leistung({ inputValue: 2000, inputUnit: 'w' });
/** Laufzeit, bis ein Gerät mit kw Kilowatt genau 1 kWh verbraucht hat. */
function runtimeFor1kWh(kw: number): string {
  const min = Math.round(60 / kw);
  if (min < 60) return `${min} Min.`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ${min % 60} Min.`;
  return `rund ${n(min / 60, 0)} h`;
}
const geraeteRows: Array<[string, number]> = [
  ['LED-Lampe (Beispiel)', 9],
  ['Laptop-Netzteil (Beispiel)', 65],
  ['Mikrowelle (Beispiel)', 800],
  ['Wasserkocher (Beispiel)', 2000],
  ['Rechnerische Grenze eines 16-A-Stromkreises (230 V × 16 A)', 230 * 16],
  ['Dreiphasiger Anschluss mit 16 A (3 × 230 V × 16 A)', 3 * 230 * 16],
];
const geraeteTable = table(
  ['Gerät / Anschluss', 'Watt', 'Kilowatt', 'Laufzeit bis 1 kWh'],
  geraeteRows.map(([label, w]) => {
    const kw = val(leistung({ inputValue: w, inputUnit: 'w' }), 'kw');
    return [label, n(w, 0), n(kw, 3), runtimeFor1kWh(kw)];
  })
);
const kw110 = leistung({ inputValue: 110, inputUnit: 'kw' });
const ps150 = leistung({ inputValue: 150, inputUnit: 'ps' });
const kw1 = leistung({ inputValue: 1, inputUnit: 'kw' });
const hp400 = leistung({ inputValue: 400, inputUnit: 'hp' });
const kw147 = leistung({ inputValue: 147, inputUnit: 'kw' });
const kwA2 = leistung({ inputValue: 35, inputUnit: 'kw' });
const kwA2Basis = leistung({ inputValue: 70, inputUnit: 'kw' });
const kwA1 = leistung({ inputValue: 11, inputUnit: 'kw' });
const kettleKwh = val(watt2000, 'kw') * (3 / 60);

// ---------------------------------------------------------------------------
// Drehmoment
// ---------------------------------------------------------------------------
const drehmoment = engine('drehmoment-umrechner');
const nmTable = table(
  ['Nm', 'ft-lb', 'in-lb', 'kpm'],
  [5, 10, 25, 50, 90, 110, 140, 200].map((nm) => {
    const r = drehmoment({ inputValue: nm, inputUnit: 'nm' });
    return [n(nm, 0), n(val(r, 'ftlb'), 1), n(val(r, 'inlb'), 0), n(val(r, 'kpm'), 2)];
  })
);
const ftlbList = [20, 50, 80, 100, 150]
  .map((f) => `- ${f} ft-lb = ${n(drehmoment({ inputValue: f, inputUnit: 'ftlb' }).primary.value as number, 1)} Nm`)
  .join('\n');
const inlb100 = drehmoment({ inputValue: 100, inputUnit: 'inlb' });
const ftlb100 = drehmoment({ inputValue: 100, inputUnit: 'ftlb' });
const kpm12 = drehmoment({ inputValue: 12, inputUnit: 'kpm' });
const ftlb80 = drehmoment({ inputValue: 80, inputUnit: 'ftlb' });
// Verlängerung in Schlüsselachse: M_Schraube = M_eingestellt × (L + E) / L
const EXT_L = 0.4;
const EXT_E = 0.1;
const extSet = 100;
const extReal = (extSet * (EXT_L + EXT_E)) / EXT_L;
const extFix = (extSet * EXT_L) / (EXT_L + EXT_E);
// Handkraft am Griff: F = M / Hebel; kp-Wert über die kpm-Umrechnung des Rechners
const LEVERS_M = [0.25, 0.4, 0.6];
const handForceTable = table(
  ['Drehmoment', 'Hebel 25 cm', 'Hebel 40 cm', 'Hebel 60 cm'],
  [25, 50, 90, 120, 200].map((nm) => {
    const kpm = val(drehmoment({ inputValue: nm, inputUnit: 'nm' }), 'kpm');
    return [`${nm} Nm`, ...LEVERS_M.map((l) => `${n(nm / l, 0)} N (≈ ${n(kpm / l, 1)} kg)`)];
  })
);
const smallNmList = [2, 3, 4, 5, 6, 8]
  .map((nm) => `- ${nm} Nm = ${n(val(drehmoment({ inputValue: nm, inputUnit: 'nm' }), 'inlb'), 1)} in-lb`)
  .join('\n');
const stem5Inlb = val(drehmoment({ inputValue: 5, inputUnit: 'nm' }), 'inlb');
const ftlbOne = drehmoment({ inputValue: 1, inputUnit: 'ftlb' });
const force120 = val(drehmoment({ inputValue: 120, inputUnit: 'nm' }), 'kpm');
const stand75 = drehmoment({ inputValue: 75 * 0.4, inputUnit: 'kpm' });

// ---------------------------------------------------------------------------
// Dichte
// ---------------------------------------------------------------------------
const dichte = engine('dichte-umrechner');
const matRows: Array<[string, number]> = [
  ['Benzin (etwa)', 0.74],
  ['Diesel (etwa)', 0.83],
  ['Wasser (4 °C)', 1.0],
  ['Beton (etwa)', 2.4],
  ['Aluminium', 2.7],
  ['Kupfer', 8.96],
];
const matTable = table(
  ['Stoff', 'g/cm³ = kg/l', 'kg/m³', 'lb/ft³'],
  matRows.map(([label, g]) => {
    const r = dichte({ inputValue: g, inputUnit: 'gcm3' });
    return [label, n(val(r, 'gcm3'), 2), n(val(r, 'kgm3'), 0), n(val(r, 'lbcuft'), 1)];
  })
);
const dieselTank = 50 * val(dichte({ inputValue: 0.83, inputUnit: 'gcm3' }), 'gcm3');
const betonM3 = val(dichte({ inputValue: 2.4, inputUnit: 'gcm3' }), 'kgm3');
const lbcuft2 = dichte({ inputValue: 2, inputUnit: 'lbcuft' });
const lbcuft150 = dichte({ inputValue: 150, inputUnit: 'lbcuft' });

// ---------------------------------------------------------------------------
// Viskosität
// ---------------------------------------------------------------------------
const viskositaet = engine('viskositaet-umrechner');
const oilRows: Array<[string, number, number]> = [
  ['Wasser, 20 °C', 1.004, 0.998],
  ['Hydrauliköl ISO VG 32, 40 °C', 32, 0.87],
  ['Hydrauliköl ISO VG 46, 40 °C', 46, 0.87],
  ['Getriebeöl ISO VG 220, 40 °C', 220, 0.89],
];
const oilTable = table(
  ['Flüssigkeit', 'kinematisch (mm²/s = cSt)', 'Dichte angenommen', 'dynamisch (mPa·s = cP)', 'Pa·s'],
  oilRows.map(([label, nu, rho]) => {
    const r = viskositaet({ inputValue: nu * rho, inputUnit: 'mpas' });
    return [label, n(nu, 1), `${n(rho, 3)} g/cm³`, n(val(r, 'mpas'), 1), n(val(r, 'pas'), 4)];
  })
);
const cst100 = viskositaet({ inputValue: 100 * 0.9, inputUnit: 'cp' });
const poise15 = viskositaet({ inputValue: 15, inputUnit: 'poise' });
const sheetRows: Array<[string, number, string]> = [
  ['1 cP', 1, 'cp'],
  ['250 cP', 250, 'cp'],
  ['0,5 Pa·s', 0.5, 'pas'],
  ['3 Pa·s', 3, 'pas'],
  ['12 P', 12, 'poise'],
  ['40.000 mPa·s', 40000, 'mpas'],
];
const sheetTable = table(
  ['Angabe im Datenblatt', 'mPa·s = cP', 'Pa·s', 'Poise'],
  sheetRows.map(([label, v, unit]) => {
    const r = viskositaet({ inputValue: v, inputUnit: unit });
    return [label, n(val(r, 'mpas'), 0), n(val(r, 'pas'), 4), n(val(r, 'mpas') / 100, 2)];
  })
);
const resinA = viskositaet({ inputValue: 1200, inputUnit: 'cp' });
const resinB = viskositaet({ inputValue: 0.8, inputUnit: 'pas' });
const resinRatio = val(resinA, 'mpas') / val(resinB, 'mpas');
const pas1 = viskositaet({ inputValue: 1, inputUnit: 'pas' });
const pas025 = viskositaet({ inputValue: 0.25, inputUnit: 'pas' });
// 2 Stokes = 200 mm²/s; bei 0,9 g/cm³ Dichte
const stokesOil = viskositaet({ inputValue: 200 * 0.9, inputUnit: 'mpas' });

// ---------------------------------------------------------------------------
// Datenspeicher
// ---------------------------------------------------------------------------
const speicher = engine('daten-speicher-umrechner');
const capRows: Array<[string, number, string]> = [
  ['64 GB', 64, 'gb'],
  ['128 GB', 128, 'gb'],
  ['256 GB', 256, 'gb'],
  ['512 GB', 512, 'gb'],
  ['2 TB', 2, 'tb'],
  ['4 TB', 4, 'tb'],
  ['8 TB', 8, 'tb'],
];
const capTable = table(
  ['Angabe auf der Packung', 'Byte', 'Anzeige Windows', 'Differenz'],
  capRows.map(([label, v, unit]) => {
    const r = speicher({ inputValue: v, inputUnit: unit });
    const gib = val(r, 'gib');
    const shownWin = gib >= 1024 ? `${n(gib / 1024, 2)} TB (${n(gib, 1)} GB)` : `${n(gib, 1)} GB`;
    // Windows zeigt ab 1.024 GiB in „TB“ (eigentlich TiB) an, der Abstand wächst dann auf gut 9 %
    const loss = unit === 'tb' ? 1 - gib / 1024 / val(r, 'tb') : 1 - gib / val(r, 'gb');
    return [label, n(val(r, 'gb') * 1e9, 0), shownWin, `${n(loss * 100, 1)} %`];
  })
);
const cap2tb = speicher({ inputValue: 2, inputUnit: 'tb' });
const ram16 = speicher({ inputValue: 16, inputUnit: 'gib' });
// KB-Werte: der Rechner hat kein KB-Feld, daher über Byte (KB × 1.000 bzw. KiB × 1.024) eingeben
const kbDez = (kb: number) => speicher({ inputValue: kb * 1000, inputUnit: 'byte' });
const kbBin = (kb: number) => speicher({ inputValue: kb * 1024, inputUnit: 'byte' });
const KB_WERTE = [500, 50000, 175000, 1000000, 5000000, 25000000];
const kbTable = table(
  ['Kilobyte', 'Byte (1 KB = 1.000 Byte)', 'in GB (dezimal)', 'Byte (1 KiB = 1.024 Byte)', 'in GiB (binär, Windows)'],
  KB_WERTE.map((kb) => {
    const d = kbDez(kb);
    const b = kbBin(kb);
    return [`${n(kb, 0)} KB`, n(val(d, 'bits') / 8, 0), n(val(d, 'gb'), 6), n(val(b, 'bits') / 8, 0), n(val(b, 'gib'), 6)];
  })
);
const kb175Dez = kbDez(175000);
const kb175Bin = kbBin(175000);
const kb3Dez = kbDez(3);
const kb3Bin = kbBin(3);
const kbProMbDez = val(speicher({ inputValue: 1, inputUnit: 'mb' }), 'bits') / 8 / 1000;
const kibProMib = val(speicher({ inputValue: 1024 * 1024, inputUnit: 'byte' }), 'bits') / 8 / 1024;

// ---------------------------------------------------------------------------
// Papierformat
// ---------------------------------------------------------------------------
const papier = engine('papierformat-din-rechner');
const formats = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
const paperTable = table(
  ['Format', 'Maße', 'Fläche', '1 Blatt 80 g/m²', '1 Blatt 120 g/m²'],
  formats.map((f) => {
    const r80 = papier({ dinFormat: f, grammage: 80, sheetCount: 1 });
    const r120 = papier({ dinFormat: f, grammage: 120, sheetCount: 1 });
    return [
      f.toUpperCase(),
      String(r80.primary.formattedValue).replace(/ \(.*\)$/, '').replace(/\d{4,}/g, (d) => n(Number(d), 0)),
      `${n(val(r80, 'sheetWeight') / 80, 4)} m²`,
      `${n(val(r80, 'sheetWeight'), 2)} g`,
      `${n(val(r120, 'sheetWeight'), 2)} g`,
    ];
  })
);
/** Max. A4 sheets the engine still classifies with the given letter label. */
function maxSheets(grammage: number, label: string): number {
  let last = 0;
  for (let s = 1; s <= 500; s++) {
    if (shown(papier({ dinFormat: 'a4', grammage, sheetCount: s }), 'letterCheck') === label) last = s;
  }
  return last;
}
const STD = 'Standardbrief bis 20g';
const KOMPAKT = 'Kompaktbrief bis 50g';
const letterRows = table(
  ['Papier', 'Standardbrief (bis 20 g)', 'Kompaktbrief (bis 50 g)'],
  [80, 100, 120].map((g) => [`A4, ${g} g/m²`, `bis ${maxSheets(g, STD)} Blatt`, `bis ${maxSheets(g, KOMPAKT)} Blatt`])
);
const ream80 = papier({ dinFormat: 'a4', grammage: 80, sheetCount: 500 });
const ream100 = papier({ dinFormat: 'a4', grammage: 100, sheetCount: 500 });
const maxStd80 = maxSheets(80, STD);
const a4w = 210 / 25.4;
const a4h = 297 / 25.4;

// ---------------------------------------------------------------------------
// Kraft
// ---------------------------------------------------------------------------
const kraft = engine('kraft-umrechner');
const kraftRows: Array<[string, number, string]> = [
  ['1 N', 1, 'n'],
  ['10 N', 10, 'n'],
  ['100 N', 100, 'n'],
  ['1 kN', 1, 'kn'],
  ['10 kN', 10, 'kn'],
  ['25 kN', 25, 'kn'],
  ['100 kN', 100, 'kn'],
];
const kraftTable = table(
  ['Kraft', 'Newton', 'Kilopond', 'Pound-force', 'entspricht Masse'],
  kraftRows.map(([label, v, unit]) => {
    const r = kraft({ inputValue: v, inputUnit: unit });
    const kg = val(r, 'tonnes') * 1000;
    return [label, n(val(r, 'n'), 1), n(val(r, 'kp'), 2), n(val(r, 'lbf'), 2), kg < 1000 ? `${n(kg, kg < 10 ? 2 : 1)} kg` : `${n(kg / 1000, 3)} t`];
  })
);
const kraftPerson = kraft({ inputValue: 80, inputUnit: 'kp' });
const kraftMoon = val(kraftPerson, 'n') * (1.62 / 9.80665);
const kraft1kN = kraft({ inputValue: 1, inputUnit: 'kn' });
const kraft10kN = kraft({ inputValue: 10, inputUnit: 'kn' });
const kraftStrap = kraft({ inputValue: 25, inputUnit: 'kn' });

// ---------------------------------------------------------------------------
// Gewicht / Masse
// ---------------------------------------------------------------------------
const gewicht = engine('gewicht-masse-umrechner');
const lbsRows = [120, 140, 160, 180, 200, 220, 250];
const lbsTable = table(
  ['Pfund (lbs)', 'Kilogramm', 'Kopfrechnung (Hälfte minus 10 %)'],
  lbsRows.map((lb) => {
    const r = gewicht({ inputValue: lb, inputUnit: 'lbs' });
    return [`${lb} lbs`, `${n(val(r, 'kg'), 2)} kg`, `${n(lb / 2 - lb / 20, 1)} kg`];
  })
);
const ozRows = [1, 4, 8, 16];
const ozTable = table(
  ['Unzen (oz)', 'Gramm'],
  ozRows.map((oz) => [`${oz} oz`, `${n(val(gewicht({ inputValue: oz, inputUnit: 'oz' }), 'g'), 1)} g`])
);
const stoneLbs = 11 * 14 + 4;
const stoneKg = val(gewicht({ inputValue: stoneLbs, inputUnit: 'lbs' }), 'kg');
const lbInGram = val(gewicht({ inputValue: 1, inputUnit: 'lbs' }), 'g');
const lb180 = val(gewicht({ inputValue: 180, inputUnit: 'lbs' }), 'kg');
/** Teilt eine Pfund-Angabe in ganze lb und Rest-oz (1 lb = 16 oz). */
function lbOz(lbs: number): string {
  let lb = Math.floor(lbs);
  let oz = Math.round((lbs - lb) * 16 * 10) / 10;
  if (oz >= 16) {
    lb += 1;
    oz -= 16;
  }
  return `${lb} lb ${n(oz, 1)} oz`;
}
const birthGrams = [2500, 3000, 3250, 3500, 3750, 4000];
const birthTable = table(
  ['Gramm', 'Pfund dezimal', 'Pfund und Unzen'],
  birthGrams.map((g) => {
    const lbs = val(gewicht({ inputValue: g, inputUnit: 'g' }), 'lbs');
    return [`${n(g, 0)} g`, `${n(lbs, 3)} lbs`, lbOz(lbs)];
  })
);
const birth7lb8oz = val(gewicht({ inputValue: 7 * 16 + 8, inputUnit: 'oz' }), 'g');
const birth7point8 = val(gewicht({ inputValue: 7.8, inputUnit: 'lbs' }), 'g');
const birth3450 = val(gewicht({ inputValue: 3450, inputUnit: 'g' }), 'lbs');
const bag50lb = val(gewicht({ inputValue: 50, inputUnit: 'lbs' }), 'kg');
const bag23kg = val(gewicht({ inputValue: 23, inputUnit: 'kg' }), 'lbs');
const oz1InG = val(gewicht({ inputValue: 1, inputUnit: 'oz' }), 'g');

// ---------------------------------------------------------------------------
// Zoll in cm
// ---------------------------------------------------------------------------
const zoll = engine('zoll-in-cm-rechner');
const zollCm = (inch: number) => val(zoll({ inches: inch }), 'cm');
const zoll14 = zoll({ inches: 14 });
const zoll14Diag = val(zoll14, 'cm');
const zoll1610W = (zoll14Diag * 16) / Math.sqrt(16 * 16 + 10 * 10);
const zoll1610H = (zoll14Diag * 10) / Math.sqrt(16 * 16 + 10 * 10);
const zoll169Area = val(zoll14, 'width16_9') * val(zoll14, 'height16_9');
const zoll1610Area = zoll1610W * zoll1610H;

// ---------------------------------------------------------------------------
// Geschwindigkeit
// ---------------------------------------------------------------------------
const tempo = engine('geschwindigkeit-umrechner');
const tempoRows = [30, 50, 70, 100, 130];
const tempoTable = table(
  ['km/h', 'm/s (Weg in 1 Sekunde)', 'mph', 'Knoten'],
  tempoRows.map((kmh) => {
    const r = tempo({ inputValue: kmh, inputUnit: 'kmh' });
    return [`${kmh} km/h`, `${n(val(r, 'ms'), 2)} m`, n(val(r, 'mph'), 1), n(val(r, 'kn'), 1)];
  })
);
const paceRows: Array<[string, number]> = [
  ['7:00', 7],
  ['6:00', 6],
  ['5:30', 5.5],
  ['5:00', 5],
  ['4:30', 4.5],
  ['4:00', 4],
];
const paceTable = table(
  ['Pace (min/km)', 'km/h', 'mph', 'Zeit für 10 km'],
  paceRows.map(([label, minPerKm]) => {
    const r = tempo({ inputValue: 60 / minPerKm, inputUnit: 'kmh' });
    const total = minPerKm * 10;
    const h = Math.floor(total / 60);
    const m = Math.round(total - h * 60);
    return [label, n(val(r, 'kmh'), 2), n(val(r, 'mph'), 2), h > 0 ? `${h}:${String(m).padStart(2, '0')} h` : `${m} min`];
  })
);
const tempo50 = tempo({ inputValue: 50, inputUnit: 'kmh' });
const soundAt = (celsius: number) => 331.3 * Math.sqrt(1 + celsius / 273.15);
const soundCold = tempo({ inputValue: soundAt(0), inputUnit: 'ms' });
const soundHigh = tempo({ inputValue: soundAt(-56.5), inputUnit: 'ms' });

// ---------------------------------------------------------------------------
// Zeit
// ---------------------------------------------------------------------------
const zeit = engine('zeit-umrechner');
const zeitMinRows = [5, 10, 12, 15, 20, 30, 40, 45, 50];
const zeitMinTable = table(
  ['Minuten', 'Dezimalstunden'],
  zeitMinRows.map((m) => [`${m} min`, n(val(zeit({ value: m, fromUnit: 'minutes', toUnit: 'hours' }), 'hours'), 4)])
);
const zeitMillion = zeit({ value: 1000000, fromUnit: 'seconds', toUnit: 'days' });
const zeitBillion = zeit({ value: 1000000000, fromUnit: 'seconds', toUnit: 'years' });
const zeitPregnancy = zeit({ value: 40, fromUnit: 'weeks', toUnit: 'days' });
const zeitYearWeeks = zeit({ value: 1, fromUnit: 'years', toUnit: 'weeks' });
const zeitMonth = zeit({ value: 1 / 12, fromUnit: 'years', toUnit: 'hours' });

// ---------------------------------------------------------------------------
// Länge
// ---------------------------------------------------------------------------
const laenge = (value: number, fromUnit: string, toUnit: string) => calculateLengthConversion({ value, fromUnit, toUnit });
const heightRows: Array<[number, number]> = [
  [5, 4],
  [5, 6],
  [5, 9],
  [5, 11],
  [6, 0],
  [6, 2],
];
const heightTable = table(
  ['Angabe', 'Zoll gesamt', 'Zentimeter'],
  heightRows.map(([ft, inch]) => {
    const total = ft * 12 + inch;
    return [`${ft}′${inch}″`, `${total} in`, `${n(Number(laenge(total, 'in', 'cm').primary.value), 1)} cm`];
  })
);
const raceRows: Array<[string, number]> = [
  ['5 km', 5],
  ['10 km', 10],
  ['Halbmarathon (21,0975 km)', 21.0975],
  ['Marathon (42,195 km)', 42.195],
];
const raceTable = table(
  ['Strecke', 'Meilen'],
  raceRows.map(([label, km]) => [label, `${n(Number(laenge(km, 'km', 'mi').primary.value), 2)} mi`])
);
const len180In = Number(laenge(180, 'cm', 'in').primary.value);
const len180Ft = Math.floor(len180In / 12);
const len180Rest = len180In - len180Ft * 12;

// ---------------------------------------------------------------------------
// Temperatur
// ---------------------------------------------------------------------------
const temp = (value: number, fromUnit: string, toUnit: string) => {
  const r = calculateTemperatureConversion({ value, fromUnit, toUnit });
  if (r.error) throw new Error(`page-content/einheiten: Temperatur ${value} ${fromUnit} → ${r.error}`);
  return Number(r.primary.value);
};
const OFEN_F = [300, 325, 350, 375, 400, 425, 450, 475];
const ofenTable = table(
  ['Rezeptangabe', 'genau umgerechnet', 'am Ofen einstellen (auf 5 °C gerundet)'],
  OFEN_F.map((fahrenheit) => {
    const c = temp(fahrenheit, 'F', 'C');
    return [`${fahrenheit} °F`, `${n(c, 1)} °C`, `${n(Math.round(c / 5) * 5, 0)} °C`];
  })
);
const t20F = temp(20, 'C', 'F');
const t22F = temp(22, 'C', 'F');
const t2F = temp(2, 'C', 'F');

// ---------------------------------------------------------------------------
// Binär / Hex / Dezimal
// ---------------------------------------------------------------------------
const zahlensystem = engine('binaer-hex-dezimal-umrechner');
const dezimalNach = (value: number) => zahlensystem({ mode: 'convert', inputBase: '10', numberValue: String(value) });
const neg13 = dezimalNach(-13);
const zk13 = dezimalNach(256 - 13);
const zk1 = dezimalNach(256 - 1);
const zk128 = dezimalNach(256 - 128);
const bitRows = [8, 16, 32].map((bits) => {
  const max = dezimalNach(2 ** bits - 1);
  return [`${bits} Bit`, `0 bis ${shown(max, 'decimal')}`, shown(max, 'hex'), `−${n(2 ** (bits - 1), 0)} bis ${n(2 ** (bits - 1) - 1, 0)}`];
});

export const EINHEITEN_PAGE_CONTENT: PageContentMap = {
  'volumen-umrechner': {
    sections: [
      {
        title: 'Liter, Milliliter und Kubikmeter im Haushalt',
        content: `Ein Liter ist ein Würfel mit 10 cm Kantenlänge, also 1 dm³. Ein Milliliter ist genau ein Kubikzentimeter. Damit lassen sich Mengen vom Schnapsglas bis zum Wasserzähler in einer Reihe lesen:\n\n${volTable}`,
      },
      {
        title: 'Wo beim Umrechnen von Volumen Fehler passieren',
        content: `- **Wasserrechnung:** Versorger rechnen in Kubikmetern ab. 45 m³ Jahresverbrauch sind ${n(val(volWater, 'liters'), 0)} Liter. Wer m³ für Liter hält, unterschätzt den Verbrauch um den Faktor 1.000.\n- **Hubraum:** Ein Motor mit 1.598 cm³ hat ${n(val(volHubraum, 'liters'), 3)} Liter Hubraum und wird deshalb als „1,6-Liter-Motor“ bezeichnet.\n- **Gallone ist nicht gleich Gallone:** Eine britische Gallone sind ${n(val(volUkGal, 'usgal'), 3)} US-Gallonen. Verbrauchsangaben in „miles per gallon“ aus Großbritannien und den USA sind daher nicht direkt vergleichbar.\n- **Kubik zählt dreifach:** Zwischen Liter und Kubikmeter liegt der Faktor 1.000, obwohl zwischen Dezimeter und Meter nur der Faktor 10 liegt (10 × 10 × 10).`,
      },
      {
        title: 'Volumen umrechnen: Komma verschieben statt rechnen',
        content: `Zwischen den metrischen Hohlmaßen liegt immer eine Zehnerpotenz. Beim Umrechnen verschieben Sie deshalb nur das Komma:\n\n${table(['Von → nach', 'Faktor', 'Komma', 'Beispiel'], [
          ['ml → l', '÷ 1.000', '3 Stellen nach links', '330 ml = 0,33 l'],
          ['l → ml', '× 1.000', '3 Stellen nach rechts', '1,5 l = 1.500 ml'],
          ['l → m³', '÷ 1.000', '3 Stellen nach links', '2.500 l = 2,5 m³'],
          ['m³ → l', '× 1.000', '3 Stellen nach rechts', '0,08 m³ = 80 l'],
          ['cm³ (ccm) → l', '÷ 1.000', '3 Stellen nach links', '1.998 cm³ = 1,998 l'],
          ['cl → l', '÷ 100', '2 Stellen nach links', '70 cl = 0,7 l'],
          ['dl → l', '÷ 10', '1 Stelle nach links', '5 dl = 0,5 l'],
          ['hl → l', '× 100', '2 Stellen nach rechts', '1,5 hl = 150 l'],
        ])}\n\nCentiliter, Deziliter und Hektoliter kennt der Rechner nicht als Einheit; rechnen Sie sie mit der Tabelle in Liter um und geben Sie dann Liter ein. Die Werte aus den häufigsten Suchanfragen, direkt mit dem Rechner ermittelt:\n\n${volSuchTable}`,
      },
    ],
    faqs: [
      {
        question: 'Wie viele Liter Wasser passen in einen Pool mit 4 × 3 m und 1,2 m Wassertiefe?',
        answer: `Länge × Breite × Tiefe ergibt 4 × 3 × 1,2 = ${n(val(volPool, 'm3'), 1)} m³. Das sind ${n(val(volPool, 'liters'), 0)} Liter. Bei runden oder schrägen Becken rechnen Sie zuerst die Grundfläche aus und multiplizieren dann mit der mittleren Wassertiefe.`,
      },
      {
        question: 'Wie viel Milliliter hat eine 12-oz-Getränkedose aus den USA?',
        answer: `12 US fl oz sind ${n(val(volCan, 'ml'), 1)} ml, also etwas mehr als eine deutsche 0,33-l-Dose. Bei britischen Produkten ist die Imperial-Unze etwas kleiner, das Ergebnis weicht dann um rund 4 % ab.`,
      },
      {
        question: 'Sind 1 Liter und 1 dm³ exakt gleich groß?',
        answer: 'Ja. Seit 1964 ist der Liter als genau ein Kubikdezimeter festgelegt. Die frühere Definition über die Masse von 1 kg Wasser ergab ein um wenige Millionstel größeres Volumen und gilt nicht mehr.',
      },
      {
        question: '1200 ml – wie viel Liter sind es?',
        answer: `1.200 ml sind ${n(val(vol1200ml, 'liters'), 3)} Liter. Ein Liter hat 1.000 Milliliter, also teilen Sie durch 1.000: das Komma rückt drei Stellen nach links. Eine 1,5-Liter-Flasche fasst demnach 300 ml mehr als diese Menge.`,
      },
      {
        question: 'Hubraum 4 Liter = wie viel m³?',
        answer: `4 Liter Hubraum sind ${n(val(vol4l, 'm3'), 4)} m³ oder ${n(val(vol4l, 'ml'), 0)} cm³. In Kubikmetern gibt man Hubraum praktisch nie an, üblich sind Liter oder cm³ (ccm). Steht im Fahrzeugschein zum Beispiel 3.996 cm³, wird das auf „4,0 Liter“ gerundet.`,
      },
      {
        question: 'Wie schreibt man 1450 Liter als Dezimalzahl in Kubikmetern?',
        answer: `1.450 Liter sind ${n(val(vol1450l, 'm3'), 3)} m³. Ein Kubikmeter fasst 1.000 Liter; 1.450 : 1.000 ergibt 1,45. Umgekehrt entspricht das ${n(val(vol1450l, 'ml'), 0)} Millilitern. Bei Wasser wiegen 1,45 m³ etwa 1,45 Tonnen.`,
      },
    ],
  },

  'energie-arbeit-umrechner': {
    sections: [
      {
        title: 'Energieeinheiten im Vergleich: kWh, MJ, kcal und BTU',
        content: `Stromzähler zählen Kilowattstunden, Datenblätter von Brennstoffen nennen oft Megajoule, Lebensmittel Kilokalorien und US-Geräte BTU. Die Tabelle zeigt typische Werte, gerechnet mit den Faktoren dieses Rechners:\n\n${enTable}`,
      },
      {
        title: 'Leistung oder Energie? Drei typische Missverständnisse',
        content: `- **kW und kWh:** Kilowatt ist eine Leistung, Kilowattstunde eine Energiemenge. Ein Heizlüfter mit 2 kW, der 3 Stunden läuft, verbraucht 6 kWh, das sind ${n(val(enHeater, 'mj'), 1)} MJ.\n- **BTU bei Klimageräten:** Die Angabe „9.000 BTU“ meint eigentlich BTU pro Stunde, also eine Kühlleistung. 9.000 BTU sind ${n(val(enAc9000, 'kwh'), 2)} kWh; pro Stunde abgegeben ergibt das ${n(val(enAc9000, 'kwh'), 2)} kW Kälteleistung. Die elektrische Aufnahme des Geräts ist kleiner.\n- **Gas in m³ und kWh:** Der Gaszähler misst Kubikmeter, abgerechnet wird in kWh. Gerechnet wird Kubikmeter × Zustandszahl × Brennwert; beide Werte stehen auf Ihrer Rechnung. Mit angenommenen 0,95 und 11 kWh/m³ werden aus 1.000 m³ genau ${n(enGasKwh, 0)} kWh oder ${n(val(enGas, 'mj'), 0)} MJ.`,
      },
      {
        title: 'Wasser erwärmen: vom Wasserkocher bis zum Vollbad in kWh',
        content: `Die Kilokalorie war ursprünglich als die Wärme definiert, die 1 kg Wasser um 1 Grad erwärmt. Das macht sie zum bequemsten Zwischenschritt, wenn Sie wissen wollen, wie viel Energie in warmem Wasser steckt. Ein Liter Wasser wiegt dabei rund ein Kilogramm.\n\n**Beispiel Vollbad, Schritt für Schritt:**\n1. Wassermenge: 150 Liter, also etwa 150 kg.\n2. Temperaturunterschied: Leitungswasser mit 10 °C soll auf 40 °C, das sind 30 Kelvin.\n3. Wärmemenge: 150 × 30 = 4.500 kcal.\n4. Umrechnen: Geben Sie 4.500 kcal in den Rechner ein. Er zeigt ${n(val(enBath, 'kwh'), 2)} kWh oder ${n(val(enBath, 'mj'), 1)} MJ.\n5. Kosten abschätzen: Mit einem Beispielpreis von ${n(EN_PRICE_EXAMPLE, 2)} € je kWh Strom kostet die reine Wärme für das Bad etwa ${n(val(enBath, 'kwh') * EN_PRICE_EXAMPLE, 2)} €.\n\nWeitere Mengen, gleich gerechnet:\n\n${enWaterTable}\n\nDie Werte sind die Nutzwärme im Wasser. Verluste in Speicher, Leitungen und Heizgerät kommen im Alltag dazu; die tatsächlichen Kosten Ihrer Anlage schätzt der [Warmwasserkosten-Rechner](/rechner/warmwasserkosten-rechner/) ab.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viele kWh sind 1 Megajoule?',
        answer: `1 MJ sind ${n(val(enMj, 'kwh'), 4)} kWh. Im Kopf teilen Sie den MJ-Wert durch 3,6; umgekehrt ergibt kWh × 3,6 die Megajoule.`,
      },
      {
        question: 'Wie viele Kilokalorien entsprechen einer Kilowattstunde?',
        answer: `1 kWh entspricht ${n(val(enKwh, 'kcal'), 1)} kcal. Rein rechnerisch steckt in einer Kilowattstunde Strom also etwa so viel Energie wie in 860 kcal Nahrung.`,
      },
      {
        question: 'Wie viel kW Kühlleistung hat ein Klimagerät mit 12.000 BTU?',
        answer: `12.000 BTU pro Stunde entsprechen ${n(val(enAc12000, 'kwh'), 2)} kW Kühlleistung. Vergleichen Sie beim Kauf die Kühlleistung in kW mit der Leistungsaufnahme in kW: Das Verhältnis zeigt, wie effizient das Gerät arbeitet.`,
      },
      {
        question: 'Sind die „Calories“ auf US-Lebensmitteln Kilokalorien?',
        answer: `Ja. Auf amerikanischen Nährwerttabellen steht „Calories“ für Kilokalorien. Ein Riegel mit 250 Calories liefert also 250 kcal, das sind ${n(val(enUsCal, 'kj'), 0)} kJ oder ${n(val(enUsCal, 'kwh'), 3)} kWh. Deutsche Verpackungen nennen den Brennwert ohnehin in kJ und kcal nebeneinander.`,
      },
      {
        question: 'Wie viel Arbeit in Joule ist es, 50 kg drei Meter hochzuheben?',
        answer: `Die Hubarbeit ist Masse × Erdbeschleunigung × Höhe: 50 kg × 9,81 m/s² × 3 m = ${n(val(enLift, 'kj') * 1000, 1)} J. In Kilowattstunden sind das nur ${n(val(enLift, 'kwh'), 5)} kWh. Um auf eine einzige kWh zu kommen, müssten Sie die Last rund ${n(1 / val(enLift, 'kwh'), 0)}-mal anheben.`,
      },
    ],
  },

  'flaeche-umrechner': {
    sections: [
      {
        title: 'Grundstücke, Felder und US-Wohnungen: Flächen auf einen Blick',
        content: `Bei Grundstücken in Deutschland stehen meist Quadratmeter oder Ar im Grundbuch, Landwirte rechnen in Hektar, Immobilienanzeigen aus den USA in Square Feet. So hängen die Einheiten zusammen:\n\n${flTable}`,
      },
      {
        title: 'Typische Fehler bei Flächeneinheiten',
        content: `- **Faktor 100 statt 10:** Bei Flächen quadriert sich der Längenfaktor. 1 m² sind 100 dm² oder 10.000 cm², und 1 km² sind ${n(val(flKm2, 'm2'), 0)} m².\n- **Preise pro m² und pro Hektar:** Ein Preis von 1 € je m² entspricht 10.000 € je Hektar. Wer bei Ackerland die Einheit verwechselt, liegt um den Faktor 10.000 daneben.\n- **Square Feet in Exposés:** Eine US-Wohnung mit 1.500 sq ft hat ${n(val(flSqft1500, 'm2'), 1)} m².`,
      },
      {
        title: 'Morgen in Quadratmeter: alte Flächenangaben richtig deuten',
        content: `In Erbschaften, alten Kaufverträgen und Gesprächen unter Landwirten taucht noch der Morgen auf. Er war kein einheitliches Maß, jedes Land hatte seinen eigenen. Mit dem metrischen System führte der Norddeutsche Bund 1869 einen Morgen von 25 Ar ein, vier davon ergeben einen Hektar. Die Tabelle zeigt verbreitete historische Werte. Der Rechner kennt den Morgen nicht als Einheit, deshalb sind die Zeilen mit dem jeweiligen Wert in m² gerechnet:\n\n${flMorgenTable}\n\nWie groß der Unterschied ist, zeigt ein Beispiel: 3 Morgen sind nach preußischem Maß ${n(val(flMorgen3Pr, 'm2'), 2)} m², nach badischem ${n(val(flMorgen3Bd, 'm2'), 0)} m². Das sind ${n(val(flMorgen3Bd, 'm2') - val(flMorgen3Pr, 'm2'), 0)} m² mehr, gut 40 Prozent. Klären Sie deshalb immer, welcher Morgen gemeint ist. Für Kauf, Pacht oder Erbteilung zählt ohnehin die Fläche des Flurstücks in m², wie sie in Grundbuch und Liegenschaftskataster steht.`,
      },
      {
        title: 'Bauplatz und Wohnung: zwei Rechnungen Schritt für Schritt',
        content: `**Bauplatz in Ar und Hektar:** Ein rechteckiges Grundstück misst 18 m × 34 m.\n1. Fläche: 18 × 34 = ${n(val(flPlot, 'm2'), 0)} m².\n2. Im Rechner „Quadratmeter“ wählen und ${n(val(flPlot, 'm2'), 0)} eingeben: Das ergibt ${n(val(flPlot, 'a'), 2)} Ar oder ${n(val(flPlot, 'ha'), 4)} Hektar.\n3. Preis abschätzen: Bei einem Beispielwert von ${n(FL_LAND_PRICE_EXAMPLE, 0)} € je m² kostet das Grundstück ${n(val(flPlot, 'm2') * FL_LAND_PRICE_EXAMPLE, 0)} €. Den Bodenrichtwert für Ihre Lage veröffentlicht der örtliche Gutachterausschuss, ebenfalls in € je m².\n\n**Wohnung aus einem US-Exposé:** Angegeben sind 850 sq ft.\n1. Einheit „Quadratfuß“ wählen und 850 eingeben.\n2. Ergebnis: ${n(val(flUs850, 'm2'), 2)} m².\n3. Zum Vergleich mit Ihrer eigenen Wohnung rechnen Sie umgekehrt: 72 m² geteilt durch 0,09290304 ergibt ${n(flFlat72Sqft, 0)} sq ft. Ein Ergebnis in Square Feet zeigt der Rechner nicht an, Sie können aber auch m² × 10,764 rechnen.\n\nDie Umrechnung ändert nur die Einheit, nicht die Messmethode. Eine deutsche Wohnfläche nach Wohnflächenverordnung zählt Dachschrägen und Balkone nur anteilig; wie diese Anteile genau zählen, regelt § 4 der Wohnflächenverordnung.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viele Quadratmeter sind 1.000 Square Feet?',
        answer: `1.000 sq ft sind ${n(val(flSqft1000, 'm2'), 2)} m². Als Faustregel teilen Sie Square Feet durch 10,76.`,
      },
      {
        question: 'Wie viele Acres hat ein Hektar?',
        answer: `1 Hektar sind ${n(val(flHa, 'acre'), 3)} Acres. Ein Acre ist also deutlich kleiner als ein Hektar, nämlich gut 40 Ar.`,
      },
      {
        question: 'Wie viele Morgen sind ein Hektar?',
        answer: `Beim metrischen Morgen mit 25 Ar genau 4. Mit historischen Landesmaßen weicht das ab: Ein Hektar sind ${n(10000 / 3600, 2)} badische Morgen (je 36 Ar), ${n(10000 / 3152, 2)} württembergische oder ${n(10000 / 2553.22, 2)} preußische Morgen.`,
      },
      {
        question: 'Wie viele Ar hat ein Grundstück mit 1.250 m²?',
        answer: `1.250 m² sind ${n(val(fl1250, 'a'), 2)} Ar oder ${n(val(fl1250, 'ha'), 4)} Hektar. Weil ein Ar einem Quadrat von 10 m × 10 m entspricht, teilen Sie die Quadratmeter einfach durch 100.`,
      },
      {
        question: 'Wie lang wären die Seiten eines Acres als Quadrat?',
        answer: `Etwa ${n(flAcreSide, 1)} m. Ursprünglich war der Acre aber ein langer Streifen: 1 Furlong × 1 Chain, also 660 ft × 66 ft. Das sind 43.560 sq ft, für die der Rechner ${n(val(flAcreFt, 'm2'), 2)} m² ausgibt, rund 201 m × 20 m.`,
      },
    ],
    workedExamples: [
      {
        title: 'Beispiel: Bauplatz 18 m × 34 m in Ar und Hektar',
        description: 'Ein rechteckiges Baugrundstück wird aus Quadratmetern in Ar und Hektar umgerechnet.',
        inputValues: [
          { label: 'Fläche', value: `${n(val(flPlot, 'm2'), 0)} m²` },
        ],
        inputs: { inputValue: 612, inputUnit: 'm2' },
        steps: [
          `18 m × 34 m = ${n(val(flPlot, 'm2'), 0)} m²`,
          `Ar = ${n(val(flPlot, 'm2'), 0)} / 100 = ${n(val(flPlot, 'a'), 2)} a`,
          `Hektar = ${n(val(flPlot, 'm2'), 0)} / 10.000 = ${n(val(flPlot, 'ha'), 4)} ha`,
        ],
        resultSummary: `${n(val(flPlot, 'm2'), 0)} m² = ${n(val(flPlot, 'a'), 2)} Ar = ${n(val(flPlot, 'ha'), 4)} ha`,
      },
    ],
  },

  'radioaktivitaet-strahlendosis-rechner': {
    sections: [
      {
        title: 'Dosisleistung in µSv/h in eine Jahresdosis umrechnen',
        content: `Messgeräte und das Messnetz des Bundesamts für Strahlenschutz (BfS) zeigen eine **Dosisleistung** in Mikrosievert pro Stunde, nicht eine Dosis. Für die Jahresdosis multiplizieren Sie mit 8.760 Stunden:\n\n${doseTable}\n\nNach Angaben des BfS liegt die natürliche Gamma-Ortsdosisleistung in Deutschland je nach Ort zwischen 0,05 und 0,2 µSv/h. Regen kann den Wert kurzzeitig bis auf etwa das Dreifache anheben, weil er Folgeprodukte von Radon aus der Luft auswäscht. Die Ortsdosisleistung erfasst nur die Strahlung von außen; Radon in der Atemluft und Stoffe aus der Nahrung kommen bei der gesamten natürlichen Jahresdosis hinzu.`,
      },
      {
        title: 'Was sich nicht einfach umrechnen lässt',
        content: `- **Becquerel in Sievert:** Bq beschreibt, wie viele Kerne pro Sekunde zerfallen. Welche Dosis daraus entsteht, hängt vom Radionuklid und vom Aufnahmeweg ab (Essen, Einatmen, Bestrahlung von außen). Dafür braucht man einen Dosiskoeffizienten, ein fester Faktor existiert nicht.\n- **Gray in Sievert:** Für Gamma- und Betastrahlung ist 1 Gy etwa 1 Sv. Alphastrahlung wird mit dem Faktor 20 gewichtet, Neutronen je nach Energie unterschiedlich.\n- **rem und mrem aus US-Quellen:** 1 mrem sind ${n(val(doseOneMrem, 'usv'), 0)} µSv, 100 mrem sind ${n(val(doseMrem, 'msv'), 0)} mSv.`,
      },
    ],
    faqs: [
      {
        question: 'Mein Messgerät zeigt 0,15 µSv/h. Ist das auffällig?',
        answer: `Nein, der Wert liegt im natürlichen Bereich von 0,05 bis 0,2 µSv/h, den das BfS für Deutschland angibt. Hochgerechnet auf ein Jahr im Freien wären das ${n(val(dose015, 'msv'), 2)} mSv. Einfache Zählrohre messen zudem mit größerer Unsicherheit als die Sonden des Messnetzes.`,
      },
      {
        question: 'Welcher Grenzwert gilt für die Bevölkerung?',
        answer: `Für Einzelpersonen der Bevölkerung gilt nach § 80 Strahlenschutzgesetz ein Grenzwert von 1 mSv (${n(val(doseLimit, 'usv'), 0)} µSv) effektiver Dosis pro Kalenderjahr. Er betrifft Strahlung aus Anlagen und dem Umgang mit radioaktiven Stoffen. Für natürliche Strahlung gibt es keinen Grenzwert, und medizinische Untersuchungen werden ebenfalls nicht angerechnet.`,
      },
    ],
  },

  'druck-umrechner': {
    sections: [
      {
        title: 'Reifendruck-Tabelle: bar, PSI und kPa',
        content: `Kompressoren an Tankstellen zeigen je nach Hersteller bar, PSI oder kPa. Die Zeilen bis 3,5 bar betreffen Auto und Transporter, die höheren Werte Fahrradreifen:\n\n${druckTable}\n\nUmgekehrt, für Angaben auf US-Reifen und Fahrradmänteln:\n\n${psiList}`,
      },
      {
        title: 'Überdruck, Absolutdruck und Luftdruck im Wetterbericht',
        content: `Ein Reifenfüller misst den **Überdruck** gegenüber der Umgebungsluft. Zeigt er 2,5 bar, herrschen im Reifen absolut etwa ${n(druckAbs, 2)} bar, weil die Atmosphäre mit ${n(Number(druckAtm.primary.value), 5)} bar hinzukommt. Der Luftdruck im Wetterbericht ist dagegen ein Absolutdruck: 1.013 hPa sind ${n(Number(druckWetter.primary.value), 3)} bar oder ${n(val(druckWetter, 'psi'), 1)} PSI.\n\nFür Wasserleitungen und Pumpen hilft eine Faustregel: 1 bar entspricht dem Druck einer etwa 10 m hohen Wassersäule.`,
      },
      {
        title: 'Druckwerte aus Haus, Werkstatt und Wetter umgerechnet',
        content: `Nicht nur am Reifen begegnen Ihnen verschiedene Einheiten: Barometer zeigen hPa, Kompressoren und Hydraulikpumpen oft bar und PSI, technische Datenblätter MPa. Die Ausgangswerte in der Tabelle sind Beispiele zur Orientierung; maßgeblich sind die Angaben Ihres Geräts oder Ihres Wasserversorgers.\n\n${druckAlltagTable}\n\nDie Spalte hPa gilt zugleich für Millibar, denn 1 hPa ist genau 1 mbar.`,
      },
      {
        title: 'Typische Fehler beim Umrechnen von Druckeinheiten',
        content: `- **mbar mit bar verwechseln:** Zwischen beiden liegt der Faktor 1.000. 1.013 mbar sind 1,013 bar und nicht 1.013 bar.\n- **Pa statt hPa auswählen:** Wer den Wetterwert 1.013 als Pascal eingibt, erhält ${n(val(druckPaFalsch, 'bar'), 5)} bar statt rund 1 bar. Prüfen Sie deshalb die Ausgangseinheit, bevor Sie ein Ergebnis übernehmen.\n- **Mit 14 statt 14,5 rechnen:** Die grobe Faustzahl kostet am Reifen Genauigkeit. Für 2,5 bar ergäbe sie ${n(druckPsiGrob, 0)} PSI, das sind tatsächlich nur ${n(val(druckPsiGrobBar, 'bar'), 2)} bar und damit rund ${n(2.5 - val(druckPsiGrobBar, 'bar'), 2)} bar zu wenig.\n- **Ergebnis zu stark runden:** Bei Barometerwerten zählt jedes Hektopascal. Runden Sie bar-Werte aus dem Wetterbericht daher auf drei Nachkommastellen, nicht auf eine.`,
      },
    ],
    faqs: [
      {
        question: 'Welcher PSI-Wert entspricht 2,5 bar?',
        answer: `2,5 bar sind ${n(val(druck25, 'psi'), 2)} PSI. Am Kompressor stellen Sie also 36 PSI ein, wenn der Hersteller 2,5 bar vorgibt.`,
      },
      {
        question: 'Soll der Reifendruck kalt oder warm gemessen werden?',
        answer: 'Die Herstellerangaben am Tankdeckel oder in der Türsäule gelten für kalte Reifen. Nach längerer Fahrt liegt der gemessene Wert höher; lassen Sie dann keine Luft ab, sondern prüfen Sie nach dem Abkühlen erneut.',
      },
      {
        question: 'Was bedeuten psi, psig und psia?',
        answer: `psig (gauge) ist der Überdruck gegenüber der Umgebung, psia (absolute) der Druck gegenüber Vakuum. Die Differenz ist der Luftdruck, auf Meereshöhe ${n(val(druckAtm, 'psi'), 2)} PSI. Reifendruck wird immer als psig angegeben, auch wenn nur „psi“ dasteht.`,
      },
      {
        question: 'Wie rechne ich kPa in bar um?',
        answer: `100 kPa sind 1 bar, Sie teilen den kPa-Wert also durch 100. Im Rechner geben Sie kPa mal 10 als hPa ein. Beispiel: Steht auf einem Reifendruckschild 230 kPa, sind das ${n(val(druckKpa230, 'bar'), 2)} bar oder ${n(val(druckKpa230, 'psi'), 1)} PSI.`,
      },
      {
        question: 'Wie viel bar sind 1 N/mm²?',
        answer: `1 N/mm² ist genau 1 MPa und damit ${n(val(druckMpa1, 'bar'), 0)} bar oder ${n(val(druckMpa1, 'psi'), 0)} PSI. N/mm² finden Sie oft bei Festigkeitsangaben in Datenblättern. Ein Hydrauliksystem mit 25 MPa arbeitet also mit ${n(val(druckMpa25, 'bar'), 0)} bar, das entspricht ${n(val(druckMpa25, 'psi'), 0)} PSI.`,
      },
    ],
  },

  'drehzahl-umfangsgeschwindigkeit-rechner': {
    sections: [
      {
        title: 'Umfangsgeschwindigkeit typischer Werkzeuge und Räder',
        content: `Die Geschwindigkeit am Rand wächst mit dem Durchmesser und mit der Drehzahl. Die letzte Spalte zeigt für Trennscheiben, bei welcher Drehzahl der Rand ${DISC_LIMIT_MS} m/s erreicht, die häufigste Freigabe solcher Scheiben:\n\n${toolTable}`,
      },
      {
        title: 'So prüfen Sie, ob Scheibe und Maschine zusammenpassen',
        content: `1. Auf jeder Trenn- und Schruppscheibe sind die zulässige Umfangsgeschwindigkeit in m/s und die höchste Drehzahl in U/min aufgedruckt.\n2. Die Leerlaufdrehzahl auf dem Typenschild der Maschine darf diese Drehzahl nicht überschreiten.\n3. Niemals eine größere Scheibe auf eine kleine Maschine montieren: Eine 230-mm-Scheibe bei 11.000 U/min liefe mit ${n(val(wrongDisc, 'vms'), 1)} m/s am Rand, weit über jeder Freigabe.\n\nDer Durchmesser wirkt linear: Bei 6.600 U/min läuft eine 115-mm-Scheibe mit ${n(val(small230, 'vms'), 1)} m/s, eine 230-mm-Scheibe mit ${n(val(big230, 'vms'), 1)} m/s. Beim Bohren gilt dasselbe umgekehrt: Halber Bohrerdurchmesser braucht für dieselbe Schnittgeschwindigkeit die doppelte Drehzahl.`,
      },
      {
        title: 'Drehzahl beim Bohren: Tabelle und Vorgehen',
        content: `Die passende Schnittgeschwindigkeit v_c hängt von Werkstoff und Bohrer ab und steht im Datenblatt oder auf der Verpackung des Herstellers. Die Tabelle rechnet vier Beispielwerte in Drehzahlen um:\n\n${drillTable}\n\nSo gehen Sie mit einem 8-mm-Bohrer vor, wenn der Hersteller zum Beispiel 25 m/min angibt:\n\n1. Formel nach der Drehzahl umstellen: n = v_c × 1.000 / (π × d).\n2. Werte einsetzen: 25 × 1.000 / (π × 8) ergibt ${n(drill8, 0)} U/min.\n3. Liegt das Ergebnis zwischen zwei Stufen Ihrer Maschine, nehmen Sie die niedrigere. Bei 900 U/min zeigt der Rechner ${n(val(drill8Check, 'vc'), 1)} m/min, also knapp unter der Vorgabe.`,
      },
      {
        title: 'Häufige Rechenfehler bei Drehzahl und Umfangsgeschwindigkeit',
        content: `- **Radius statt Durchmesser:** Die Formel braucht den vollen Durchmesser. Wer bei einer 125-mm-Scheibe 62,5 mm einträgt, erhält bei 11.000 U/min nur ${n(val(disc125Radius, 'vms'), 1)} m/s statt ${n(val(disc125, 'vms'), 1)} m/s und unterschätzt die Randgeschwindigkeit um die Hälfte.\n- **m/min und m/s verwechseln:** Schnittgeschwindigkeiten für Bohrer und Fräser stehen meist in m/min, Freigaben auf Schleifscheiben in m/s. Dazwischen liegt der Faktor 60: ${n(val(disc125, 'vc'), 1)} m/min sind ${n(val(disc125, 'vms'), 1)} m/s.\n- **Zoll nicht umrechnen:** Ein 10-Zoll-Sägeblatt hat 254 mm Durchmesser. Bei 4.000 U/min sind das ${n(val(saw10Inch, 'vms'), 1)} m/s; mit „10“ im Millimeterfeld kämen nur ${n(val(saw10Wrong, 'vms'), 2)} m/s heraus.`,
      },
    ],
    faqs: [
      {
        question: 'Wie oft dreht sich ein Fahrradlaufrad bei 25 km/h?',
        answer: `Bei rund 700 mm Außendurchmesser dreht das Rad mit etwa ${n(bikeRpm25, 0)} U/min. Kleinere Räder drehen bei gleichem Tempo entsprechend schneller.`,
      },
      {
        question: 'Warum haben große Winkelschleifer eine niedrigere Drehzahl?',
        answer: `Weil die Randgeschwindigkeit sonst die Freigabe der Scheibe überschreiten würde. Für ${DISC_LIMIT_MS} m/s darf eine 230-mm-Scheibe höchstens etwa ${n(rpmFor(230, DISC_LIMIT_MS), 0)} U/min drehen, eine 115-mm-Scheibe dagegen etwa ${n(rpmFor(115, DISC_LIMIT_MS), 0)} U/min.`,
      },
      {
        question: 'Wie rechne ich U/min in rad/s und Hertz um?',
        answer: `Teilen Sie die Drehzahl durch 60, dann erhalten Sie Umdrehungen pro Sekunde, also Hertz: 3.000 U/min sind ${n(3000 / 60, 0)} Hz. Für die Winkelgeschwindigkeit multiplizieren Sie zusätzlich mit 2π, so werden aus 3.000 U/min ${n(val(omega3000, 'omega'), 1)} rad/s. Der Durchmesser spielt dabei keine Rolle.`,
      },
      {
        question: 'Wird eine Trennscheibe langsamer, wenn sie abgenutzt ist?',
        answer: `Die Drehzahl bleibt gleich, die Geschwindigkeit am Rand sinkt aber mit dem Durchmesser. Eine 125-mm-Scheibe läuft bei 11.000 U/min mit ${n(val(disc125, 'vms'), 1)} m/s; ist sie auf 90 mm abgeschliffen, sind es nur noch ${n(val(disc125Worn, 'vms'), 1)} m/s. Das erklärt, warum eine weit heruntergeschliffene Scheibe merklich schlechter schneidet.`,
      },
    ],
  },

  'dezibel-schalldruck-umrechner': {
    sections: [
      {
        title: 'Pegeltabelle: dB, Schalldruck und Lautstärkeeindruck',
        content: `Die Tabelle setzt jeden Pegel in Bezug zu 60 dB, etwa einem normalen Gespräch. So sehen Sie, wie schnell Energie und Schalldruck mit wenigen Dezibel wachsen:\n\n${dbTable}`,
      },
      {
        title: 'Pegel addieren und Abstand richtig einschätzen',
        content: `- **Mehrere gleiche Quellen:** 2 gleich laute Quellen ergeben +3 dB, 4 Quellen +6 dB, 10 Quellen +10 dB.\n- **Ungleich laute Quellen:** Liegt eine Quelle 10 dB unter der anderen, trägt sie kaum bei: 60 dB und 50 dB ergeben zusammen ${n(sum60plus50, 1)} dB.\n- **Doppelter Abstand:** Bei einer punktförmigen Quelle im Freien sinkt der Pegel um etwa 6 dB, der Schalldruck halbiert sich dabei auf das ${n(distRatio, 2)}-Fache.\n- **dB oder dB(A):** Der Zusatz (A) bedeutet, dass tiefe und sehr hohe Frequenzen wie beim menschlichen Gehör schwächer gewichtet werden. Werte mit und ohne A-Bewertung sind nicht direkt vergleichbar.`,
      },
      {
        title: 'Wie lange ein Pegel bis zum Tageswert von 80 oder 85 dB(A) reicht',
        content: `Am Arbeitsplatz zählt nicht der Spitzenwert, sondern der Tages-Lärmexpositionspegel: die Schallenergie eines Tages, gemittelt auf 8 Stunden. Weil jede Erhöhung um 3 dB die Energie verdoppelt, halbiert sich die Zeit bis zum gleichen Tageswert mit jeden 3 dB mehr. Die Tabelle rechnet mit den Energiefaktoren dieses Rechners und nimmt an, dass der Rest des Tages leise ist und kein Gehörschutz getragen wird:\n\n${lexTable}\n\n80 dB(A) ist der untere, 85 dB(A) der obere Auslösewert der Lärm- und Vibrations-Arbeitsschutzverordnung. Schon ${lexTime(lexHours(91, 85))} mit 91 dB(A) belasten das Gehör also so stark wie ein voller Arbeitstag mit 85 dB(A).`,
      },
      {
        title: 'Praxisbeispiel: Das Lärmschild am Rasenmäher richtig lesen',
        content: `Rasenmäher, Laubbläser und viele Baumaschinen müssen nach der Geräte- und Maschinenlärmschutzverordnung (32. BImSchV) den garantierten Schallleistungspegel L_WA tragen. Diese Zahl beschreibt, wie viel Schall das Gerät insgesamt abgibt, nicht den Pegel an Ihrem Ohr. So schätzen Sie ihn ab, hier mit dem Beispielwert ${LWA_MOWER} dB auf dem Schild:\n\n1. **Formel für eine Quelle auf dem Boden:** Schalldruckpegel = L_WA − 10 × log₁₀(2π × r²), r ist der Abstand in Metern.\n2. **Am Griff (etwa 1 m):** ${n(mower1, 1)} dB(A), das sind ${n(mowerP, 3)} Pa Schalldruck.\n3. **Am Gartenzaun (10 m):** ${n(mower10, 1)} dB(A). Zehnfacher Abstand senkt den Pegel um 20 dB.\n4. **Tagesdosis:** Mit ${n(mower1, 1)} dB(A) am Ohr ist ein Tageswert von 80 dB(A) nach ${lexTime(lexHours(mower1, 80))} erreicht, 85 dB(A) nach ${lexTime(lexHours(mower1, 85))}.\n\nDas Ergebnis ist eine Näherung für freies Gelände. Hauswände und Mauern werfen Schall zurück und erhöhen den Pegel; Motor und Schneidwerk sitzen zudem nicht genau 1 m vom Ohr entfernt.`,
      },
    ],
    faqs: [
      {
        question: 'Ab welchem Lärmpegel muss der Arbeitgeber Gehörschutz bereitstellen?',
        answer: 'Nach der Lärm- und Vibrations-Arbeitsschutzverordnung muss er ab dem unteren Auslösewert von 80 dB(A) Tages-Lärmexpositionspegel geeigneten Gehörschutz zur Verfügung stellen. Ab dem oberen Auslösewert von 85 dB(A) muss er dafür sorgen, dass der Gehörschutz auch getragen wird. Für Spitzenschalldruck gelten 135 und 137 dB(C).',
      },
      {
        question: 'Wie viel Pascal sind 94 dB?',
        answer: `94 dB entsprechen ${n(val(db94, 'pressure'), 3)} Pa, also fast genau 1 Pascal. Deshalb arbeiten viele Schallkalibratoren mit 94 dB als Prüfpegel.`,
      },
      {
        question: 'Welche Lärmrichtwerte gelten nachts in einem Wohngebiet?',
        answer: `Für Geräusche von Anlagen, etwa Gewerbebetrieben, Klimageräten oder Wärmepumpen, nennt die TA Lärm Immissionsrichtwerte vor dem Fenster: in allgemeinen Wohngebieten 55 dB(A) tags und 40 dB(A) nachts, in reinen Wohngebieten 50 und 35 dB(A), in Misch- und Dorfgebieten 60 und 45 dB(A). Die Nacht reicht von 22 bis 6 Uhr. Einzelne kurze Geräuschspitzen dürfen den Richtwert tags um höchstens 30 dB(A) und nachts um höchstens 20 dB(A) übersteigen. Der Sprung von 55 auf 40 dB(A) wirkt nach der Faustregel dieses Rechners etwa ${n(quietNight, 1)}-mal leiser. Für Baustellen und Sportanlagen gelten eigene Vorschriften.`,
      },
      {
        question: 'Wie rechne ich das Hintergrundgeräusch aus einer Messung heraus?',
        answer: `Pegel werden über die Energie subtrahiert, nicht direkt: L_Quelle = 10 × log₁₀(10^(L_gesamt/10) − 10^(L_Hintergrund/10)). Zeigt das Messgerät mit laufender Maschine ${bgTotal} dB(A) und ohne sie ${bgOnly} dB(A), erzeugt die Maschine allein ${n(bgMachine, 1)} dB(A), nicht 5 dB(A). Beträgt der Unterschied nur 3 dB, sind Maschine und Hintergrund gleich laut; bei weniger als 3 dB ist die Maschine leiser als der Hintergrund und das Ergebnis wird unsicher.`,
      },
    ],
  },

  'schuhe-kleidergroessen-umrechner': {
    sections: [
      {
        title: 'Schuhgrößen-Tabelle EU, UK und US nach der Formel dieses Rechners',
        content: `Die Werte stammen aus denselben Näherungsformeln, die der Rechner oben verwendet. Hersteller weichen davon oft um eine halbe Größe ab, vor allem bei Sportschuhen:\n\n${shoeTable}`,
      },
      {
        title: 'Fußlänge messen und die passende Größe ablesen',
        content: `1. Messen Sie am Nachmittag oder Abend im Stehen, denn dann sind die Füße am längsten.\n2. Stellen Sie die Ferse an eine Wand, legen Sie ein Blatt Papier darunter und markieren Sie die Spitze des längsten Zehs.\n3. Messen Sie beide Füße und nehmen Sie den größeren Wert.\n4. Suchen Sie in der Tabelle die erste Größe, deren Fußlänge Ihren Messwert erreicht. Bei 24,5 cm ist das nach dieser Formel EU ${n(eu245, 1)}, bei 26,5 cm EU ${n(eu265, 1)}.`,
      },
      {
        title: 'Kinderschuhe: Innenlänge und Fußlänge in Zentimetern',
        content: `Für Kinderschuhe nennen deutsche Händler fast immer die EU-Größe. Die Innenlänge folgt direkt aus dem Pariser Stich: EU-Größe × 2/3 cm. Der Rechner zieht davon pauschal ${n(shoeAllowance, 1)} cm Spielraum ab und gibt das Ergebnis als empfohlene Fußlänge aus. UK und US zählen Kindergrößen auf eigenen Kinderskalen, die dieser Rechner nicht abbildet; die Tabelle zeigt deshalb nur EU und Zentimeter:\n\n${kidShoeTable}\n\nKleinkinder ziehen beim Anprobieren häufig die Zehen ein. Der Daumentest an der Schuhspitze sagt dann wenig, die gemessene Fußlänge ist verlässlicher.`,
      },
      {
        title: 'Schritt für Schritt: Schuhe im US- oder UK-Onlineshop bestellen',
        content: `1. **Fuß messen:** Angenommen, der längere Fuß misst ${n(shopFoot, 1)} cm und Sie suchen einen Damenschuh.\n2. **EU-Größe bestimmen:** Die erste Größe, deren Fußlänge laut Rechner ${n(shopFoot, 1)} cm erreicht, ist EU ${n(shopEu, 1)}.\n3. **Umrechnen:** Mit EU ${n(shopEu, 1)} und „Damen“ zeigt der Rechner ${shown(shopWomen, 'usSize')} und ${shown(shopWomen, 'ukSize')}.\n4. **Auf Handelsgrößen runden:** Shops führen nur ganze und halbe Nummern. Die nächste halbe Größe ist US ${n(halfSize(val(shopWomen, 'usSize')), 1)} bzw. UK ${n(halfSize(val(shopWomen, 'ukSize')), 1)}.\n5. **Größentabelle der Marke prüfen:** Steht dort eine Länge in Zentimetern, klären Sie, ob Fuß- oder Innenlänge gemeint ist. Rund 1 cm Unterschied entspricht 1,5 EU-Größen (1 cm ÷ 2/3 cm).\n\n**Typische Fehler:** Wer versehentlich die Herrenspalte liest, landet bei EU ${n(shopEu, 1)} auf ${shown(schuhe({ euSize: shopEu, gender: 'men' }), 'usSize')} und bestellt anderthalb Nummern zu klein. Ebenso leicht werden UK und US verwechselt: Bei Damen liegt UK laut Rechner zwei Nummern unter US, bei Herren nur eine halbe. Und weil die Formeln Näherungen sind, können Marken um eine halbe oder ganze Größe abweichen. Lesen Sie vor der Bestellung die Rückgabebedingungen.`,
      },
    ],
    faqs: [
      {
        question: 'Welche EU-Schuhgröße passt bei 26,5 cm Fußlänge?',
        answer: `Nach der Formel des Rechners EU ${n(eu265, 1)}. Liegt Ihr Messwert knapp unter einer Grenze, probieren Sie bei Wanderschuhen und Sneakern eher die größere Größe, weil dort Platz für dickere Socken nötig ist.`,
      },
      {
        question: 'Ist US 8 bei Damen und Herren dieselbe Größe?',
        answer: `Nein. Bei Herren entspricht US 8 nach diesem Rechner etwa EU ${n(euUs8Men, 1)}, bei Damen etwa EU ${n(euUs8Women, 1)}. Damengrößen liegen in der US-Zählung um 1,5 Nummern höher. Achten Sie bei Unisex-Modellen darauf, welche Skala angegeben ist.`,
      },
      {
        question: 'Welche Schuhgröße braucht ein Kind mit 15 cm Fußlänge?',
        answer: `Nach der Formel des Rechners EU ${n(eu15, 1)}; die Innenlänge dieses Schuhs beträgt ${n((eu15 * 2) / 3, 1)} cm. Kinderfüße wachsen schnell, messen Sie deshalb vor jedem Kauf neu, statt einfach die Größe des letzten Paares zu übernehmen.`,
      },
      {
        question: 'Warum zeigt der Rechner Zwischenwerte wie US 8,4?',
        answer: `Die Umrechnung ist eine durchgehende Formel, keine Größentabelle eines Herstellers. EU 42 ergibt bei Herren rechnerisch US ${n(Number(shoe42.primary.value), 3)}, angezeigt als ${shoe42.primary.formattedValue}. Im Handel gibt es nur ganze und halbe Größen, Sie wählen also die nächste halbe Nummer, hier US ${n(halfSize(Number(shoe42.primary.value)), 1)}. Da jede Marke eigene Leisten verwendet, bleibt deren Größentabelle die letzte Instanz.`,
      },
    ],
  },

  'datenrate-bandbreite-umrechner': {
    sections: [
      {
        title: 'Downloadzeiten nach Tarif und Dateigröße',
        content: `Berechnet mit dem Rechner und seinem Standardwert von 10 % Overhead, der die reine Übertragungszeit um 10 % verlängert. WLAN, ein langsamer Server oder parallele Nutzung im Haushalt verlängern die Zeiten zusätzlich:\n\n${dlTable}`,
      },
      {
        title: 'Mbit/s, MB/s und MiB/s auseinanderhalten',
        content: `- **Mbit/s** nennt der Anbieter im Tarif. **MB/s** zeigen Browser und Spiele-Launcher. Der Faktor ist 8: Ein Speedtest mit 92 Mbit/s bedeutet höchstens ${n(val(dlSpeedtest, 'theoreticalSpeed'), 1)} MB/s.\n- **Gigabit-Anschluss:** 1.000 Mbit/s sind theoretisch ${n(val(dlGigRaw, 'theoreticalSpeed'), 0)} MB/s, mit Overhead eher ${n(val(dlGig, 'effectiveSpeed'), 1)} MB/s. Ältere Festplatten, LAN-Ports mit 100 Mbit/s oder WLAN bremsen oft stärker als die Leitung.\n- **MiB/s:** Manche Programme rechnen binär. 1 MiB/s sind 1,049 MB/s, der Unterschied ist für die Zeitschätzung klein.\n- **Upload getrennt prüfen:** Bei DSL und Kabel ist der Upload meist deutlich langsamer als der Download. Für Cloud-Backups zählt nur der Upload.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viel MB/s sind 1 Gbit/s wirklich?',
        answer: `Rechnerisch ${n(val(dlGigRaw, 'theoreticalSpeed'), 0)} MB/s, mit dem Overhead-Zuschlag von 10 % des Rechners etwa ${n(val(dlGig, 'effectiveSpeed'), 1)} MB/s. Ein Gigabyte ist dann in rund ${shown(dlGig, 'duration')} geladen, sofern Gegenstelle und eigenes Netzwerk mithalten.`,
      },
      {
        question: 'Wie lange dauert ein Cloud-Backup von 1 TB?',
        answer: `Mit 40 Mbit/s Upload und 10 % Overhead etwa ${shown(dlBackup, 'duration')}, also mehrere Tage Dauerbetrieb. Mit 1.000 Mbit/s Upload, wie bei manchen Glasfasertarifen, reichen dafür etwa ${shown(dlBackupFast, 'duration')} aus. Planen Sie das erste Voll-Backup daher über Nacht oder am Wochenende ein.`,
      },
    ],
    workedExamples: [
      {
        title: 'Beispiel: 100-GB-Spiel über Glasfaser mit 1 Gbit/s',
        description: 'Ein großes Spiel wird über einen Gigabit-Anschluss geladen; der Rechner schlägt 10 % Overhead auf die Downloadzeit auf.',
        inputValues: [
          { label: 'Größe', value: '100 GB' },
          { label: 'Leitung', value: '1.000 Mbit/s' },
          { label: 'Overhead', value: '10 %' },
        ],
        inputs: { fileSizeGb: 100, bandwidthMbits: '1000', overheadLoss: 10 },
        steps: [
          `1.000 Mbit/s / 8 = ${n(val(dlExample, 'theoreticalSpeed'), 0)} MB/s`,
          `mit 10 % Overhead: 125 / 1,1 = ${n(val(dlExample, 'effectiveSpeed'), 2)} MB/s`,
          `100.000 MB / ${n(val(dlExample, 'effectiveSpeed'), 2)} MB/s = ${n(Number(dlExample.primary.value), 0)} Sekunden`,
        ],
        resultSummary: `ca. ${shown(dlExample, 'duration')}`,
      },
    ],
  },

  'leistung-umrechner': {
    sections: [
      {
        title: 'PS in kW: typische Motorleistungen',
        content: `In der Zulassungsbescheinigung steht die Leistung in Kilowatt (Feld P.2), in Prospekten meist zusätzlich in PS. Die Tabelle zeigt gängige Werte samt US-Horsepower:\n\n${psTable}\n\nUmgekehrt, häufige kW-Werte aus dem Fahrzeugschein:\n\n${kwList}`,
      },
      {
        title: 'PS, hp und Watt: wo die Unterschiede liegen',
        content: `- **PS und hp sind nicht gleich:** Ein US-Motor mit 300 hp hat ${n(val(hp300, 'ps'), 1)} PS. Bei kleinen Motoren fällt der Unterschied kaum auf, bei Sportwagen sind es einige PS.\n- **Elektrogeräte:** Ein Wasserkocher mit 2.000 W hat ${n(val(watt2000, 'kw'), 1)} kW oder ${n(val(watt2000, 'ps'), 1)} PS. Für Stromkosten zählt aber nicht die Leistung allein, sondern Leistung mal Betriebszeit.\n- **Nennleistung ist Spitzenleistung:** Der Wert im Fahrzeugschein gilt bei einer bestimmten Drehzahl. Im Alltag wird er nur selten abgerufen.`,
      },
      {
        title: 'Fahrzeugschein und Prospekt vergleichen: Schritt für Schritt',
        content:
          `Ein typischer Fall beim Autokauf: Im Inserat stehen 150 PS, in Feld P.2 der Zulassungsbescheinigung aber 110 kW. So prüfen Sie, ob das zusammenpasst:\n\n` +
          `1. **Exakten Faktor verwenden:** 1 PS ist als 75 kp·m/s definiert, das sind genau 0,73549875 kW. Umgekehrt ist 1 kW ≈ ${n(val(kw1, 'ps'), 6)} PS, eine Zahl mit unendlich vielen Nachkommastellen.\n` +
          `2. **kW in PS umrechnen:** 110 kW ÷ 0,73549875 = ${n(val(kw110, 'ps'), 2)} PS.\n` +
          `3. **Gegenprobe vom Prospekt aus:** 150 PS × 0,73549875 = ${n(val(ps150, 'kw'), 3)} kW. Im Fahrzeugschein steht der Wert gerundet als 110 kW.\n\n` +
          'Beide Angaben beschreiben denselben Motor; die Abweichung entsteht nur durch das Runden. Erst wenn PS-Angabe und kW-Wert um mehrere Kilowatt auseinanderliegen, lohnt sich eine Nachfrage beim Verkäufer, etwa wegen einer Drosselung oder einer anderen Motorvariante.\n\n' +
          '**Typische Fehler dabei:**\n\n' +
          `- **Falsche Richtung:** Wer 110 kW durch 1,36 teilt statt zu multiplizieren, erhält ${n(110 / 1.36, 1)}. Das ist die kW-Zahl eines 110-PS-Motors, nicht die PS-Zahl des eigenen Autos.\n` +
          `- **hp aus US-Datenblättern als PS gelesen:** 400 hp sind ${n(val(hp400, 'ps'), 1)} PS bzw. ${n(val(hp400, 'kw'), 1)} kW. Bei Importfahrzeugen also immer die Einheit prüfen.\n` +
          `- **Faustregel überschätzen:** Mit 1,36 statt dem exakten Faktor werden aus 147 kW ${n(147 * 1.36, 2)} statt ${n(val(kw147, 'ps'), 2)} PS. Der Fehler von weniger als 0,03 % spielt im Alltag keine Rolle.\n` +
          '- **kW und kWh beim Elektroauto verwechselt:** Die Motorleistung steht in kW, die Akkugröße in kWh. Ein Akku mit 60 kWh wäre bei dauerhaft 150 kW Motorleistung rechnerisch nach 60 ÷ 150 = 0,4 Stunden, also 24 Minuten, leer. Die Zahlen sind ein Rechenbeispiel, keine Herstellerangabe.',
      },
      {
        title: 'Watt und Kilowatt bei Haushaltsgeräten',
        content:
          `Auf dem Typenschild von Elektrogeräten steht die Leistung meist in Watt, auf der Stromrechnung dagegen der Verbrauch in Kilowattstunden. Die Tabelle rechnet beispielhafte Geräteleistungen in kW um und zeigt, wie lange das Gerät bei voller Leistung läuft, bis es 1 kWh verbraucht hat:\n\n${geraeteTable}\n\n` +
          'Die beiden letzten Zeilen sind keine Geräte, sondern reine Rechenwerte aus Spannung mal Stromstärke der Absicherung. Wie viel Sie an einer Steckdose dauerhaft betreiben dürfen, hängt von der Installation ab und gehört in die Hand einer Elektrofachkraft. Für die Kosten multiplizieren Sie die Kilowattstunden mit Ihrem Arbeitspreis; das übernimmt der [Stromkostenrechner](/rechner/stromkostenrechner/).',
      },
    ],
    faqs: [
      {
        question: 'Wie viel PS hat ein Motor mit 100 kW?',
        answer: `100 kW sind ${n(val(kw100, 'ps'), 1)} PS. Im Kopf multiplizieren Sie kW mit 1,36.`,
      },
      {
        question: 'Sind 100 hp und 100 PS dasselbe?',
        answer: `Fast. 100 hp (mechanical horsepower) sind ${n(val(hp100, 'ps'), 1)} PS bzw. ${n(val(hp100, 'kw'), 2)} kW. Die angloamerikanische Einheit ist also rund 1,4 % größer als die metrische PS.`,
      },
      {
        question: 'Warum steht im Fahrzeugschein kW statt PS?',
        answer: 'Das PS ist in Deutschland keine gesetzliche Einheit mehr. Amtlich wird Leistung in Watt bzw. Kilowatt angegeben; PS erscheint nur noch als zusätzliche Angabe, etwa in Prospekten.',
      },
      {
        question: 'Wie viel PS darf ein Motorrad für den Führerschein A2 oder A1 haben?',
        answer: `Nach § 6 der Fahrerlaubnis-Verordnung erlaubt die Klasse A2 höchstens 35 kW, das sind ${n(val(kwA2, 'ps'), 1)} PS. Zusätzlich darf das Verhältnis von Leistung zu Gewicht 0,2 kW/kg nicht übersteigen, und eine gedrosselte Maschine darf nicht von einem Motorrad mit mehr als 70 kW (${n(val(kwA2Basis, 'ps'), 1)} PS) abgeleitet sein. Für die Klasse A1 gelten 11 kW (${n(val(kwA1, 'ps'), 1)} PS), höchstens 125 cm³ Hubraum und 0,1 kW/kg.`,
      },
      {
        question: 'Was ist der Unterschied zwischen kW und kWh?',
        answer: `Kilowatt (kW) beschreibt die Leistung, also wie viel Energie pro Sekunde umgesetzt wird. Kilowattstunden (kWh) sind die Energiemenge: Leistung mal Zeit. Ein Wasserkocher mit ${n(val(watt2000, 'kw'), 0)} kW, der 3 Minuten läuft, verbraucht ${n(val(watt2000, 'kw'), 0)} kW × 0,05 h = ${n(kettleKwh, 2)} kWh. Auf der Stromrechnung eines Haushalts steht deshalb der Verbrauch in kWh, nicht die Geräteleistung.`,
      },
    ],
  },

  'drehmoment-umrechner': {
    sections: [
      {
        title: 'Umrechnungstabelle für den Drehmomentschlüssel',
        content: `Viele Drehmomentschlüssel haben nur eine Skala. Diese Tabelle hilft, wenn Werkstatthandbuch und Werkzeug unterschiedliche Einheiten verwenden:\n\n${nmTable}\n\nVon Foot-Pounds aus US-Anleitungen in Newtonmeter:\n\n${ftlbList}`,
      },
      {
        title: 'Häufige Fehler beim Anziehen nach Vorgabe',
        content: `- **in-lb und ft-lb verwechselt:** 100 in-lb sind nur ${n(Number(inlb100.primary.value), 1)} Nm, 100 ft-lb dagegen ${n(Number(ftlb100.primary.value), 1)} Nm. Wer die Einheit verwechselt, zieht zwölfmal zu fest oder zu locker an.\n- **kpm aus alten Handbüchern:** Oldtimer-Unterlagen nennen oft Kilopondmeter. 12 kpm sind ${n(Number(kpm12.primary.value), 1)} Nm; mit dem Faktor 10 im Kopf liegen Sie knapp 2 % zu hoch.\n- **Verlängerung am Schlüssel:** Eine Verlängerung in Achsrichtung vergrößert den Hebel. Bei 40 cm Schlüssellänge, 10 cm Verlängerung und 100 Nm Einstellung wirken ${n(extReal, 0)} Nm auf die Schraube. Einstellen müssten Sie ${n(extFix, 0)} Nm.\n- **Klickschlüssel lagern:** Nach der Arbeit auf den kleinsten Skalenwert zurückdrehen, damit die Feder nicht dauerhaft gespannt bleibt.`,
      },
      {
        title: 'Wie viel Handkraft ein Drehmoment am Griff verlangt',
        content: `Drehmoment ist Kraft mal Hebelarm, also ist die nötige Kraft am Griff F = M / Hebel. Gemessen wird der Hebel von der Schraubenmitte bis zur Mitte des Griffs. Die Klammerwerte zeigen, welchem Gewicht die Kraft entspricht, berechnet über die Kilopond-Umrechnung des Rechners:\n\n${handForceTable}\n\nEin langer Hebel macht die Arbeit leichter, ändert aber nichts am Moment an der Schraube. Bei Drehmomentschlüsseln ist die Länge vorgegeben; die Markierung am Griff zeigt, wo Sie ansetzen sollen, damit die Kraft am vorgesehenen Hebelarm wirkt.`,
      },
      {
        title: 'Praxisbeispiel: Fahrradvorbau mit einem in-lb-Schlüssel anziehen',
        content: `Carbon- und Aluteile am Fahrrad tragen oft eine aufgedruckte Höchstangabe in Nm, viele kleine Drehmomentschlüssel haben aber eine Skala in Inch-Pounds. So gehen Sie vor, hier mit dem Beispielwert 5 Nm am Vorbau:\n\n1. **Wert am Bauteil ablesen:** Ist er als Maximum angegeben, gilt er für jede einzelne Schraube.\n2. **Umrechnen:** 5 Nm sind ${n(stem5Inlb, 1)} in-lb. Runden Sie bei einem Höchstwert ab und stellen Sie also ${n(Math.floor(stem5Inlb), 0)} in-lb ein.\n3. **Schlüssel passend wählen:** Der Wert sollte deutlich innerhalb des Messbereichs liegen, der auf dem Schlüssel steht. Ein großer Schlüssel für Radmuttern ist für solche Momente ungeeignet.\n4. **In Durchgängen anziehen:** Mehrere Schrauben einer Klemmung abwechselnd und in kleinen Schritten anziehen, bis der Schlüssel bei jeder auslöst.\n\nWeitere kleine Werte, wie sie an Fahrrad, Motorrad-Verkleidung oder Elektronik vorkommen:\n\n${smallNmList}`,
      },
    ],
    faqs: [
      {
        question: 'Wie viele Nm sind 80 ft-lb?',
        answer: `80 ft-lb sind ${n(Number(ftlb80.primary.value), 2)} Nm. Als Faustregel multiplizieren Sie Foot-Pounds mit 1,36.`,
      },
      {
        question: 'Darf man einen Drehmomentschlüssel mit Verlängerung benutzen?',
        answer: `Ja, wenn Sie umrechnen. Das tatsächliche Moment ist eingestellter Wert × (Schlüssellänge + Verlängerung) / Schlüssellänge. Mit 40 cm Schlüssel und 10 cm Verlängerung stellen Sie für 100 Nm an der Schraube nur ${n(extFix, 0)} Nm ein. Gelenk- oder Winkeladapter verfälschen den Wert zusätzlich.`,
      },
      {
        question: 'Ist lb-ft dasselbe wie ft-lb?',
        answer: `Ja. Als Drehmomentangabe meinen ft-lb, lb-ft und lbf·ft dasselbe: ein Pound-force an einem Fuß Hebelarm, das sind ${n(Number(ftlbOne.primary.value), 4)} Nm oder ${n(val(ftlbOne, 'inlb'), 0)} in-lb. In der Technik wird lbf·ft bevorzugt, um das Drehmoment von der Energieeinheit Foot-Pound zu unterscheiden; am Zahlenwert ändert die Schreibweise nichts.`,
      },
      {
        question: 'Wie viel Kraft brauche ich für 120 Nm an den Radmuttern?',
        answer: `Mit einem Hebel von 40 cm sind es ${n(120 / 0.4, 0)} N, so viel wie das Gewicht von etwa ${n(force120 / 0.4, 1)} kg; mit 60 cm Hebel noch ${n(120 / 0.6, 0)} N. Wer sich mit 75 kg auf das Ende eines 40-cm-Radkreuzes stellt, erzeugt dagegen rund ${n(Number(stand75.primary.value), 0)} Nm, mehr als das Doppelte. Ziehen Sie deshalb von Hand vor und mit dem Drehmomentschlüssel fest.`,
      },
    ],
  },

  'dichte-umrechner': {
    sections: [
      {
        title: 'Dichte gängiger Stoffe in drei Einheiten',
        content: `Kraftstoffe und Beton schwanken je nach Sorte und Temperatur, deshalb sind diese Werte als Richtwerte markiert. Metalle wie Aluminium und Kupfer liegen sehr nah an den angegebenen Zahlen:\n\n${matTable}`,
      },
      {
        title: 'Von der Dichte zur Masse',
        content: `Masse = Dichte × Volumen. Praktisch heißt das:\n\n- Ein Tank mit 50 l Diesel wiegt bei etwa 0,83 kg/l rund ${n(dieselTank, 1)} kg, ohne Tank.\n- 1 m³ Normalbeton wiegt bei etwa 2,4 g/cm³ rund ${n(betonM3, 0)} kg, also 2,4 Tonnen. Das zählt beim Anhänger und bei der Statik.\n- **Schüttdichte beachten:** Bei Sand, Kies oder Holzpellets ist die Schüttdichte kleiner als die Dichte des Materials, weil Luft zwischen den Körnern ist. Für das Gewicht einer Ladung zählt die Schüttdichte.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viel wiegt ein Liter Diesel?',
        answer: 'Rund 0,83 kg. Der genaue Wert hängt von Sorte und Temperatur ab: Warmer Kraftstoff dehnt sich aus, ein Liter wiegt dann etwas weniger. Benzin ist mit etwa 0,74 kg pro Liter leichter.',
      },
      {
        question: 'Wie rechne ich lb/ft³ aus US-Datenblättern um?',
        answer: `Multiplizieren Sie mit 16,018. Ein Dämmstoff mit 2 lb/ft³ hat ${n(val(lbcuft2, 'kgm3'), 1)} kg/m³, Beton mit 150 lb/ft³ hat ${n(val(lbcuft150, 'kgm3'), 0)} kg/m³.`,
      },
      {
        question: 'Sind g/cm³, kg/l und t/m³ dasselbe?',
        answer: 'Ja, alle drei sind zahlengleich. 7,85 g/cm³ bei Stahl bedeuten auch 7,85 kg pro Liter und 7,85 Tonnen pro Kubikmeter. Nur kg/m³ ist um den Faktor 1.000 größer.',
      },
    ],
  },

  'viskositaet-umrechner': {
    sections: [
      {
        title: 'Kinematische Werte aus dem Datenblatt in mPa·s umrechnen',
        content: `Öldatenblätter nennen meist die **kinematische** Viskosität in mm²/s (cSt), dieser Rechner arbeitet mit der **dynamischen** in mPa·s. Die Brücke ist die Dichte: η in mPa·s = ν in mm²/s × ρ in g/cm³. Die Dichten der Öle sind typische Annahmen:\n\n${oilTable}`,
      },
      {
        title: 'Worauf Sie bei Viskositätsangaben achten sollten',
        content: `- **cSt ist nicht cP:** Beide Zahlen sind nur bei einer Dichte von 1 g/cm³ gleich. Bei Ölen liegt die dynamische Viskosität rund 10 bis 15 % unter dem cSt-Wert.\n- **Temperatur immer mitlesen:** Ein Viskositätswert ohne Temperatur ist wertlos. ISO-VG-Klassen beziehen sich auf 40 °C, SAE-Hochtemperaturwerte bei Motoröl auf 100 °C.\n- **Poise und Pascalsekunde:** 1 Pa·s sind 10 P. 15 Poise aus einer älteren Tabelle sind ${n(val(poise15, 'pas'), 2)} Pa·s oder ${n(val(poise15, 'mpas'), 0)} mPa·s.`,
      },
      {
        title: 'Datenblattangaben in alle Einheiten der dynamischen Viskosität',
        content: `Technische Merkblätter von Harzen, Klebstoffen, Lacken oder Lebensmittelzutaten nennen die dynamische Viskosität in sehr unterschiedlichen Einheiten. Mit dem Rechner umgerechnet sieht eine Auswahl so aus (Poise = mPa·s ÷ 100):\n\n${sheetTable}\n\nCentipoise und Millipascalsekunden sind zahlengleich, bei cP gibt es also nichts umzurechnen. Zwischen mPa·s und Pa·s verschieben Sie das Komma um drei Stellen.`,
      },
      {
        title: 'Zwei Gießharze vergleichen: Schritt für Schritt',
        content: `Ein typischer Fall aus der Werkstatt: Zwei Epoxid-Gießharze sollen verglichen werden, ihre Datenblätter verwenden aber verschiedene Einheiten. Die Werte sind Beispielzahlen.\n\n1. **Angaben notieren:** Harz A hat 1.200 cP, Harz B 0,8 Pa·s, beide gemessen bei 25 °C.\n2. **Auf eine Einheit bringen:** Harz A entspricht ${n(val(resinA, 'mpas'), 0)} mPa·s, Harz B ${n(val(resinB, 'mpas'), 0)} mPa·s.\n3. **Vergleichen:** Harz A ist ${n(resinRatio, 1)}-mal so zähflüssig. In einem dünnflüssigeren Harz steigen eingerührte Luftblasen schneller auf.\n4. **Messbedingungen prüfen:** Stimmt die Messtemperatur nicht überein, taugt der Vergleich nichts. Bei Farben, Gelen und vielen Harzen hängt der Wert zusätzlich von der Schergeschwindigkeit ab; gute Datenblätter nennen deshalb Messgerät, Spindel und Drehzahl. Werte aus unterschiedlichen Messmethoden lassen sich nur grob vergleichen.\n5. **Auslaufbecher-Sekunden erkennen:** Eine Auslaufzeit in Sekunden, etwa für einen 4-mm-Becher, ist keine Viskositätseinheit. Sie lässt sich hier nicht eingeben, sondern nur mit der Formel des jeweiligen Bechers in mm²/s übersetzen.`,
      },
    ],
    faqs: [
      {
        question: 'Was bedeutet ISO VG 46 bei Hydrauliköl?',
        answer: 'Die Zahl ist die mittlere kinematische Viskosität bei 40 °C in mm²/s. Ein ISO-VG-46-Öl darf zwischen 41,4 und 50,6 mm²/s liegen (±10 %). Die dynamische Viskosität in mPa·s ist wegen der geringeren Dichte etwas kleiner.',
      },
      {
        question: 'Wie rechne ich Centistokes in Centipoise um?',
        answer: `Multiplizieren Sie die cSt mit der Dichte in g/cm³. Ein Öl mit 100 cSt und 0,9 g/cm³ hat ${n(val(cst100, 'cp'), 0)} cP, das sind ${n(val(cst100, 'pas'), 2)} Pa·s.`,
      },
      {
        question: 'Was ist der Unterschied zwischen Poise und Stokes?',
        answer: `Poise misst die dynamische Viskosität: 1 P sind 0,1 Pa·s oder 100 mPa·s. Stokes misst die kinematische Viskosität: 1 St sind 1 cm²/s, also 100 mm²/s oder 100 cSt. Verbunden sind beide über die Dichte. Ein Öl mit 2 St und 0,9 g/cm³ hat 200 cSt × 0,9 = ${n(val(stokesOil, 'mpas'), 0)} mPa·s, das sind ${n(val(stokesOil, 'mpas') / 100, 1)} P.`,
      },
      {
        question: 'Wie viel mPa·s sind 1 Pa·s?',
        answer: `${n(val(pas1, 'mpas'), 0)} mPa·s, also auch ${n(val(pas1, 'cp'), 0)} cP oder 10 Poise. Kleinere Werte rechnen Sie genauso um: 0,25 Pa·s sind ${n(val(pas025, 'mpas'), 0)} mPa·s. Ein häufiger Fehler ist, nur mit 100 statt mit 1.000 zu multiplizieren, weil Pa·s mit Poise verwechselt wird.`,
      },
    ],
  },

  'daten-speicher-umrechner': {
    sections: [
      {
        title: 'Gekaufte Kapazität und Anzeige unter Windows',
        content: `Hersteller rechnen mit 1.000er-Schritten, Windows mit 1.024er-Schritten und schreibt trotzdem „GB“. Je größer das Laufwerk, desto größer der scheinbare Verlust:\n\n${capTable}`,
      },
      {
        title: 'Warum noch weniger frei ist, als die Tabelle zeigt',
        content: `- **Dateisystem und Partitionen:** Formatierung, Wiederherstellungsbereiche und bei Smartphones das Betriebssystem belegen zusätzlichen Platz. Diese Lücke ist kein Rechenfehler, sondern echte Belegung.\n- **macOS zählt dezimal:** Seit Mac OS X 10.6 zeigt der Mac Kapazitäten mit 1.000er-Präfixen an. Eine 2-TB-Platte erscheint dort als 2 TB, unter Windows als ${n(val(cap2tb, 'gib') / 1024, 2)} TB.\n- **Arbeitsspeicher ist binär:** 16 GB RAM sind in Wahrheit 16 GiB, also ${n(val(ram16, 'gb'), 2)} Milliarden Byte. Beim RAM rechnen auch Hersteller in Zweierpotenzen.`,
      },
      {
        title: 'KB in GB umrechnen: dezimal und binär',
        content: `**Dezimal sind 1.000.000 KB ein GB, binär sind 1.048.576 KiB ein GiB.** Für Kilobyte zu Gigabyte teilen Sie also durch eine Million (Herstellerangaben, macOS) oder zweimal durch 1.024 (Windows, das binär rechnet und trotzdem „KB“ schreibt).\n\n${kbTable}\n\nDer Unterschied wächst mit jeder Stufe: Zwischen KB und KiB liegen 2,4 %, zwischen GB und GiB schon gut 7 %.\n\n**So geben Sie KB in diesen Rechner ein:** Ein eigenes KB-Feld gibt es nicht. Wählen Sie „Byte“ und tippen Sie den KB-Wert mal 1.000 ein (bei einer Windows-Angabe mal 1.024), oder wählen Sie „Megabyte“ und teilen Sie den KB-Wert durch 1.000. Aus 175.000 KB werden so 175 MB, das Ergebnis lautet ${n(val(kb175Dez, 'gb'), 3)} GB.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viel Speicher zeigt Windows bei einer 2-TB-Festplatte an?',
        answer: `Etwa ${n(val(cap2tb, 'gib'), 1)} GB bzw. ${n(val(cap2tb, 'gib') / 1024, 2)} TB. Die 2.000.000.000.000 Byte sind vollständig vorhanden, Windows teilt nur durch 1.024³ statt durch 1.000³.`,
      },
      {
        question: 'Zeigt ein Mac mehr Speicher an als ein Windows-PC?',
        answer: 'Er zeigt die gleiche Byte-Menge mit dezimalen Präfixen an, deshalb wirkt die Zahl größer. Wechselt eine externe Festplatte zwischen beiden Systemen, unterscheiden sich die Angaben bei 1 TB um rund 7 %, ohne dass Daten fehlen.',
      },
      {
        question: 'Wie viel KB sind ein MB?',
        answer: `Dezimal ${n(kbProMbDez, 0)} KB, binär ${n(kibProMib, 0)} KiB (1 MiB). Nach SI stehen „Kilo“ und „Mega“ für 1.000er-Schritte; für 1.024er-Schritte legt die Norm IEC 80000-13 die Vorsätze Kibi und Mebi fest. Windows schreibt für die 1.024er-Werte allerdings weiterhin KB und MB, daher kommen beide Antworten im Alltag vor.`,
      },
      {
        question: 'Wie viel GB sind 175000 KB?',
        answer: `175.000 KB sind ${n(val(kb175Dez, 'gb'), 3)} GB (175.000.000 Byte). Stammt die Zahl aus dem Windows-Explorer, sind es 175.000 KiB = ${n(val(kb175Bin, 'bits') / 8, 0)} Byte und damit ${n(val(kb175Bin, 'gib'), 4)} GiB. Für eine Faustrechnung reicht: KB durch eine Million teilen.`,
      },
      {
        question: 'Wie viel Byte sind 3 KB?',
        answer: `${n(val(kb3Dez, 'bits') / 8, 0)} Byte, wenn 1 KB = 1.000 Byte gilt, und ${n(val(kb3Bin, 'bits') / 8, 0)} Byte, wenn mit 1 KiB = 1.024 Byte gerechnet wird. In Bit sind das ${n(val(kb3Dez, 'bits'), 0)} bzw. ${n(val(kb3Bin, 'bits'), 0)} Bit, weil jedes Byte 8 Bit hat.`,
      },
    ],
  },

  'papierformat-din-rechner': {
    sections: [
      {
        title: 'DIN-A-Formate: Maße, Fläche und Blattgewicht',
        content: `Jedes Format hat die halbe Fläche des vorigen. Das Gewicht eines Blatts ist daher einfach Grammatur × Fläche:\n\n${paperTable}`,
      },
      {
        title: 'Wie viele Blätter passen in welchen Brief?',
        content: `Der Rechner schlägt pauschal 5 g für den Umschlag auf. Damit ergibt sich für gefaltete A4-Blätter:\n\n${letterRows}\n\nSchwere Umschläge, Fensterkuverts aus Karton oder beigelegte Fotos verschieben die Grenze. Neben dem Gewicht gelten bei der Deutschen Post auch Höchstmaße und eine maximale Dicke je Briefart; aktuelle Porti und Maße finden Sie direkt bei der Post.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viel wiegt ein Paket mit 500 Blatt A4-Papier?',
        answer: `Bei 80 g/m² wiegen 500 Blatt ${n(val(ream80, 'totalWeight') / 1000, 2)} kg, bei 100 g/m² ${n(val(ream100, 'totalWeight') / 1000, 3)} kg. Verpackung kommt hinzu.`,
      },
      {
        question: 'Wie viele A4-Blätter darf ein Standardbrief enthalten?',
        answer: `Bei 80 g/m² Papier und einem leichten Umschlag bis zu ${maxStd80} Blatt, denn ein Blatt wiegt 5 g und der Standardbrief darf höchstens 20 g wiegen. Ab dem nächsten Blatt brauchen Sie einen Kompaktbrief.`,
      },
      {
        question: 'Wie groß ist DIN A4 in Zoll, und was ist US Letter?',
        answer: `DIN A4 misst ${n(a4w, 2)} × ${n(a4h, 2)} Zoll. Das US-Format Letter ist mit 8,5 × 11 Zoll (215,9 × 279,4 mm) etwas breiter und kürzer. Druckt ein amerikanisches Dokument auf A4, fehlen deshalb gelegentlich Ränder oder die letzte Zeile.`,
      },
    ],
  },

  'kraft-umrechner': {
    sections: [
      {
        title: 'Newton, Kilopond und Pound-force nebeneinander',
        content:
          `${kraftTable}\n\nDie Spalte „entspricht Masse“ zeigt, welche Masse auf der Erde (Normfallbeschleunigung 9,80665 m/s²) genau diese Gewichtskraft erzeugt. Die beliebte Faustregel „10 kN sind eine Tonne“ liegt damit um rund 2 % zu niedrig: 10 kN entsprechen ${n(val(kraft10kN, 'tonnes') * 1000, 0)} kg.`,
      },
      {
        title: 'Gewichtskraft selbst ausrechnen',
        content:
          'Die Gewichtskraft ist Masse mal Fallbeschleunigung (F = m · g). Für eine Person mit 80 kg:\n\n' +
          `1. **Masse in kg:** 80 kg. Im Rechner entspricht das der Eingabe 80 kp, weil 1 kp die Gewichtskraft von 1 kg ist.\n` +
          `2. **Mal g:** 80 × 9,80665 m/s² = ${n(val(kraftPerson, 'n'), 1)} N oder ${n(val(kraftPerson, 'kn'), 3)} kN.\n` +
          `3. **Anderer Himmelskörper:** Auf dem Mond (g ≈ 1,62 m/s²) wirken nur ${n(kraftMoon, 1)} N, die Masse bleibt aber 80 kg.\n\n` +
          'Der Rechner geht immer von der Erde aus. Für dynamische Belastungen, etwa einen Sturz ins Seil oder einen Ruck beim Abschleppen, reicht die statische Rechnung nicht: Dabei tritt kurzzeitig ein Vielfaches der Gewichtskraft auf.',
      },
    ],
    faqs: [
      {
        question: 'Wie viel Kilogramm sind 1 kN?',
        answer: `1 Kilonewton ist die Gewichtskraft von ${n(val(kraft1kN, 'tonnes') * 1000, 2)} kg auf der Erde, also rund 102 kg. Umgekehrt erzeugt 1 kg eine Gewichtskraft von 9,81 N. Streng genommen ist das keine Umrechnung zwischen gleichen Größen, denn Newton misst eine Kraft und Kilogramm eine Masse; die Verbindung ist die Erdanziehung.`,
      },
      {
        question: 'Was bedeutet die Angabe daN auf Spanngurten?',
        answer: `daN steht für Dekanewton, also 10 Newton, und liegt sehr nah an der Gewichtskraft von 1 kg. Ein Zurrgurt mit „LC 2.500 daN“ darf im geraden Zug mit 25 kN belastet werden. Das entspricht ${n(val(kraftStrap, 'kp'), 0)} kp bzw. der Gewichtskraft von ${n(val(kraftStrap, 'tonnes'), 2)} t. Wie viel Ladung ein Gurt tatsächlich sichert, hängt von Zurrart, Winkel und Reibung ab und steht nicht allein in dieser Zahl.`,
      },
    ],
  },

  'gewicht-masse-umrechner': {
    sections: [
      {
        title: 'Körpergewicht in Pfund (lbs) und Kilogramm',
        content:
          `${lbsTable}\n\nDie Kopfrechnung „Hälfte minus 10 %“ liegt nur knapp unter dem genauen Wert, weil 1 lb nicht 0,45 kg, sondern 0,45359237 kg wiegt. Für Küchenrezepte aus den USA und Großbritannien sind die Unzen wichtiger:\n\n${ozTable}`,
      },
      {
        title: 'Stone, deutsches Pfund und Zentner',
        content:
          'Im Vereinigten Königreich wird das Körpergewicht oft in Stone angegeben. 1 Stone sind 14 englische Pfund. Der Rechner kennt die Einheit nicht direkt, mit einem Zwischenschritt klappt es trotzdem:\n\n' +
          `1. **In Pfund umrechnen:** 11 st 4 lb = 11 × 14 + 4 = ${stoneLbs} lbs\n` +
          `2. **Pfund eingeben:** ${stoneLbs} lbs ergeben im Rechner ${n(stoneKg, 2)} kg\n\n` +
          'Im deutschen Alltag sind die Begriffe anders belegt: Ein Pfund auf dem Markt sind 500 g, ein Zentner 50 kg und ein Doppelzentner 100 kg. Diese Einheiten haben mit dem englischen Pfund nur den Namen gemeinsam.',
      },
      {
        title: 'Geburtsgewicht in Pfund und Unzen umrechnen',
        content:
          `In den USA und Großbritannien wird das Gewicht eines Neugeborenen fast immer als Pfund plus Unzen angegeben, etwa „7 lb 8 oz“. Der Rechner arbeitet mit einer Einheit, deshalb gehen Sie so vor:\n\n` +
          `1. **Alles in Unzen ausdrücken:** 1 lb hat 16 oz, also 7 × 16 + 8 = 120 oz.\n` +
          `2. **Unzen eingeben:** 120 oz ergeben im Rechner ${n(birth7lb8oz, 1)} g.\n` +
          `3. **Umgekehrt von Gramm aus:** 3.450 g sind ${n(birth3450, 3)} lbs. Die ganzen Pfund (7) bleiben stehen, der Rest × 16 ergibt die Unzen: ${lbOz(birth3450)}.\n\n` +
          `Häufigster Fehler: „7.8 lbs“ mit Dezimalpunkt ist nicht dasselbe wie 7 lb 8 oz. 7,8 lbs sind ${n(birth7point8, 1)} g, also ${n(birth7point8 - birth7lb8oz, 0)} g mehr. Eine Unze ist eben ein Sechzehntel Pfund, kein Zehntel.\n\n` +
          `Gewichte von 2.500 bis 4.000 g in beiden Schreibweisen:\n\n${birthTable}`,
      },
    ],
    faqs: [
      {
        question: 'Wie viel wiegt ein englisches Pfund im Vergleich zum deutschen Pfund?',
        answer: `Ein englisches Pfund (lb) wiegt ${n(lbInGram, 2)} g, ein deutsches Pfund 500 g. Wer ein Rezept mit „1 lb Butter“ mit 500 g nachkocht, nimmt also rund ${n(500 - lbInGram, 0)} g zu viel. Bei Backrezepten kann das das Ergebnis spürbar verändern.`,
      },
      {
        question: 'Wie rechne ich lbs schnell im Kopf in kg um?',
        answer: `Halbieren und davon 10 % abziehen. Bei 180 lbs: 90 − 9 = 81 kg, genau sind es ${n(lb180, 2)} kg. Für Hantelscheiben im Fitnessstudio reicht die Faustregel; für Medikamentendosierungen oder Gepäckgrenzen im Flugzeug sollten Sie den genauen Wert aus dem Rechner nehmen.`,
      },
      {
        question: 'Wie viel kg sind 50 lb Freigepäck?',
        answer: `50 lb sind ${n(bag50lb, 2)} kg. Umgekehrt wiegen 23 kg ${n(bag23kg, 2)} lb. Gibt Ihre Airline die Grenze in Pfund an, liegt ein auf genau 23 kg gepackter Koffer also rund ${n((23 - bag50lb) * 1000, 0)} g darüber. Wiegen Sie im Zweifel auf die strengere der beiden Angaben.`,
      },
      {
        question: 'Sind oz und fl oz dasselbe?',
        answer: `Nein. Die Unze (oz) ist eine Masse von ${n(oz1InG, 2)} g, die Flüssigunze (fl oz) ein Volumen: 1 US fl oz sind 29,57 ml. Steht im Rezept „8 fl oz milk“, messen Sie rund 237 ml ab und wiegen nicht 8 oz. Bei Wasser liegen beide Werte nah beieinander, bei Honig oder Öl nicht mehr; dafür ist der [Gramm-in-ml-Rechner](/rechner/gramm-in-ml-rechner/) da.`,
      },
    ],
  },

  'zoll-in-cm-rechner': {
    sections: [
      {
        title: 'Zollmaße außerhalb von Bildschirmen',
        content:
          `- **Fahrradrahmen:** Die Rahmenhöhe wird oft in Zoll angegeben. Ein 18-Zoll-Rahmen misst ${n(zollCm(18), 2)} cm, ein 20-Zoll-Rahmen ${n(zollCm(20), 2)} cm. Die Laufradgröße (etwa „28 Zoll“) ist dagegen eine historische Bezeichnung und entspricht nicht exakt dem Durchmesser.\n` +
          `- **Autofelgen:** Eine 17-Zoll-Felge hat ${n(zollCm(17), 2)} cm Felgendurchmesser. Der ganze Reifen ist deutlich größer; das rechnet der [Reifen-Abrollumfang-Rechner](/rechner/reifen-abrollumfang-rechner/).\n` +
          `- **Rohrgewinde:** Hier täuscht die Zollangabe. Ein Gewinde G ½ hat außen rund 21 mm Durchmesser, nicht ${n(zollCm(0.5) * 10, 1)} mm. Die Bezeichnung geht auf die lichte Weite alter Rohre zurück, nicht auf das Gewinde selbst. Messen Sie Gewinde deshalb nicht mit dem Zollrechner nach, sondern vergleichen Sie mit einer Gewindetabelle.`,
      },
      {
        title: 'Gleiche Diagonale, andere Fläche: 16:9 und 16:10',
        content:
          'Der Rechner gibt Breite und Höhe für das Fernsehformat 16:9 aus. Viele Laptops haben aber 16:10. Für jedes Seitenverhältnis a:b gilt: Breite = Diagonale × a ÷ √(a² + b²), Höhe = Diagonale × b ÷ √(a² + b²).\n\n' +
          `Beispiel 14-Zoll-Laptop (${n(zoll14Diag, 2)} cm Diagonale):\n\n` +
          table(
            ['Format', 'Breite', 'Höhe', 'Bildfläche'],
            [
              ['16:9', `${n(val(zoll14, 'width16_9'), 2)} cm`, `${n(val(zoll14, 'height16_9'), 2)} cm`, `${n(zoll169Area, 0)} cm²`],
              ['16:10', `${n(zoll1610W, 2)} cm`, `${n(zoll1610H, 2)} cm`, `${n(zoll1610Area, 0)} cm²`],
            ]
          ) +
          `\n\nDas 16:10-Display ist ${n(zoll169Area > 0 ? (zoll1610Area / zoll169Area - 1) * 100 : 0, 1)} % größer, obwohl beide als „14 Zoll“ verkauft werden.`,
      },
    ],
    faqs: [
      {
        question: 'Was bedeutet W32 L34 bei Jeans in Zentimetern?',
        answer: `W32 steht für eine Bundweite von 32 Zoll, also ${n(zollCm(32), 2)} cm Umfang; L34 für eine Innenbeinlänge von 34 Zoll bzw. ${n(zollCm(34), 2)} cm. Messen Sie zum Vergleich eine gut sitzende Hose flach liegend und verdoppeln Sie die Bundbreite.`,
      },
      {
        question: 'Zählt bei der Zollangabe eines Smartphones die Fläche oder die Diagonale?',
        answer: `Immer die Diagonale des sichtbaren Displays. Abgerundete Ecken werden bei vielen Herstellern so gemessen, als wäre das Display rechteckig. Weil Smartphones meist schmaler als 16:9 sind, ist die Fläche bei gleicher Zollzahl kleiner, als der Rechner für 16:9 angibt.`,
      },
    ],
  },

  'geschwindigkeit-umrechner': {
    sections: [
      {
        title: 'Typische Tempi: wie weit Sie in einer Sekunde kommen',
        content:
          `${tempoTable}\n\nDie m/s-Spalte ist zugleich der Weg pro Sekunde. Bei 50 km/h legt ein Auto ${n(val(tempo50, 'ms'), 1)} m zurück, bevor der Fuß nach einer Sekunde Reaktionszeit überhaupt auf der Bremse steht. Wie lang der gesamte Anhalteweg ist, zeigt der [Bremsweg-Rechner](/rechner/bremsweg-rechner/).`,
      },
      {
        title: 'Lauf-Pace in km/h und mph umrechnen',
        content:
          'Läufer rechnen in Minuten pro Kilometer. Die Umrechnung: km/h = 60 ÷ Pace in Minuten (Sekunden vorher in Dezimalminuten umwandeln, 5:30 sind 5,5 Minuten).\n\n' +
          `${paceTable}\n\nAuf Laufbändern, die nur mph anzeigen, tragen Sie den km/h-Wert in den Rechner ein und lesen die mph ab.`,
      },
    ],
    faqs: [
      {
        question: 'Wie viele Meter legt man bei 50 km/h in einer Sekunde zurück?',
        answer: `${n(val(tempo50, 'ms'), 2)} Meter. Dafür teilen Sie die km/h durch 3,6. Bei 100 km/h ist es doppelt so viel, also rund 28 Meter pro Sekunde. Ein kurzer Blick aufs Handy von zwei Sekunden bedeutet innerorts damit knapp 28 Meter Blindflug.`,
      },
      {
        question: 'Warum ist die Mach-Angabe des Rechners nur ein Näherungswert?',
        answer: `Die Schallgeschwindigkeit hängt von der Lufttemperatur ab. Der Rechner nimmt 343 m/s bei 20 °C an. Bei 0 °C sind es rund ${n(val(soundCold, 'ms'), 0)} m/s (${n(val(soundCold, 'kmh'), 0)} km/h), in rund 11 km Reiseflughöhe bei etwa −56,5 °C nur noch rund ${n(val(soundHigh, 'ms'), 0)} m/s (${n(val(soundHigh, 'kmh'), 0)} km/h). Ein Flugzeug erreicht dort Mach 1 also schon bei deutlich geringerer Geschwindigkeit als am Boden.`,
      },
    ],
  },

  'zeit-umrechner': {
    sections: [
      {
        title: 'Minuten in Dezimalstunden für Stundenzettel',
        content:
          `Zeiterfassungen und Rechnungen arbeiten oft mit Dezimalstunden. Die Umrechnung ist Minuten ÷ 60:\n\n${zeitMinTable}\n\n` +
          'Ein häufiger Fehler: 1:30 h als 1,30 h abrechnen. Richtig sind 1,5 h. Bei einem Stundensatz von 60 € macht das 12 € Unterschied pro Eintrag. Für ganze Arbeitstage mit Pausen eignet sich der [Arbeitszeitrechner](/rechner/arbeitszeitrechner/) besser.',
      },
      {
        title: 'Große Zahlen anschaulich gemacht',
        content:
          `- **1 Million Sekunden** sind ${shown(zeitMillion, 'human')}, also ${n(val(zeitMillion, 'days'), 2)} Tage.\n` +
          `- **1 Milliarde Sekunden** sind ${n(val(zeitBillion, 'years'), 2)} Jahre zu je 365,25 Tagen.\n` +
          `- **40 Schwangerschaftswochen** sind ${n(val(zeitPregnancy, 'days'), 0)} Tage.\n\n` +
          'Bei Jahren rechnet der Rechner mit 365,25 Tagen, dem Durchschnitt mit Schaltjahr. Ein einzelnes Kalenderjahr hat 365 oder 366 Tage, der gregorianische Kalender kommt langfristig auf 365,2425 Tage, weil drei von vier vollen Jahrhunderten kein Schaltjahr sind. Für exakte Zeiträume zwischen zwei Kalenderdaten nehmen Sie deshalb einen Datumsrechner.',
      },
    ],
    faqs: [
      {
        question: 'Wie viele Wochen hat ein Jahr?',
        answer: `Rechnerisch ${n(val(zeitYearWeeks, 'weeks'), 2)} Wochen (365,25 Tage ÷ 7). Ein normales Kalenderjahr hat 52 Wochen und einen Tag, ein Schaltjahr 52 Wochen und zwei Tage. Nach ISO 8601 hat ein Jahr deshalb 52 oder 53 Kalenderwochen.`,
      },
      {
        question: 'Wie viele Stunden hat ein Monat?',
        answer: `Das hängt vom Monat ab: Ein Februar hat 672 Stunden (im Schaltjahr 696), ein Monat mit 30 Tagen 720 und einer mit 31 Tagen 744 Stunden. Im Durchschnitt sind es ${n(val(zeitMonth, 'hours'), 1)} Stunden, das ist ein Zwölftel von 365,25 Tagen.`,
      },
    ],
  },

  'laengen-umrechner': {
    sections: [
      {
        title: 'Körpergröße in Fuß und Zoll (5′11″) umrechnen',
        content:
          'Amerikanische und britische Größenangaben kombinieren Fuß und Zoll. Rechnen Sie zuerst alles in Zoll um (Fuß × 12 + Zoll) und geben Sie diesen Wert mit „Zoll“ als Ausgangseinheit ein:\n\n' +
          `${heightTable}\n\nVorsicht bei Schreibweisen wie „5.11“ in Formularen oder Tabellen: Gemeint sind meist 5 Fuß 11 Zoll, nicht 5,11 Fuß. Wer 5,11 Fuß eingibt, erhält ${n(Number(laenge(5.11, 'ft', 'cm').primary.value), 1)} cm statt rund 180 cm.`,
      },
      {
        title: 'Laufstrecken in Meilen',
        content:
          `${raceTable}\n\nIn Trainingsplänen aus den USA steht oft „Easy Run 4 miles“. Tragen Sie die Meilen ein und wählen Kilometer als Ziel, dann sehen Sie die Strecke in der gewohnten Einheit. Für Seestrecken gilt eine andere Meile: Die Seemeile ist mit 1.852 m gut 15 % länger als die Landmeile.`,
      },
    ],
    faqs: [
      {
        question: 'Wie gebe ich 180 cm in Fuß und Zoll an?',
        answer: `180 cm sind ${n(len180In, 2)} Zoll. Teilen Sie durch 12: ${len180Ft} Fuß bleiben, der Rest sind ${n(len180Rest, 1)} Zoll. Üblich ist die Schreibweise 5′11″ (gerundet). Der Strich steht für Fuß, der Doppelstrich für Zoll.`,
      },
      {
        question: 'Ist eine Meile in den USA und in Großbritannien gleich lang?',
        answer: 'Ja, beide verwenden seit 1959 die internationale Meile mit genau 1.609,344 m. In den USA gab es daneben für die Landvermessung noch die „Survey Mile“, die um rund 3 mm länger war. Sie wurde Ende 2022 offiziell abgeschafft, für Alltag und Navigation hatte der Unterschied ohnehin keine Bedeutung.',
      },
    ],
  },

  'temperatur-umrechner': {
    sections: [
      {
        title: 'Backofen-Temperaturen aus amerikanischen Rezepten',
        content: `US-Rezepte geben die Ofentemperatur fast immer in Fahrenheit an, meist in Schritten von 25 °F. Deutsche Backöfen lassen sich dagegen oft nur in 5- oder 10-Grad-Schritten einstellen. Die mittlere Spalte ist mit dem Rechner umgerechnet, die rechte auf 5 °C gerundet:\n\n${ofenTable}\n\nAmerikanische Rezepte beziehen sich in der Regel auf Ober-/Unterhitze. Ob und wie weit Sie bei Umluft herunterregeln, steht in der Anleitung Ihres Backofens. Beim Grillen und Frittieren lohnt sich ein Thermometer, denn dort entscheiden wenige Grad über das Ergebnis.`,
      },
    ],
    faqs: [
      {
        question: 'Wie rechne ich einen Temperaturunterschied von Celsius in Fahrenheit um?',
        answer: `Bei Differenzen fällt die 32 weg, es zählt nur der Faktor 1,8. Steigt die Raumtemperatur von 20 °C (${n(t20F, 1)} °F) auf 22 °C (${n(t22F, 1)} °F), ist das ein Plus von ${n(t22F - t20F, 1)} °F. Wer die 2 Grad Unterschied wie eine Temperatur umrechnet, erhält fälschlich ${n(t2F, 1)} °F. Ein Unterschied von 1 K ist dagegen genau so groß wie 1 °C.`,
      },
    ],
  },

  'binaer-hex-dezimal-umrechner': {
    sections: [
      {
        title: 'Negative Zahlen: Minuszeichen oder Zweierkomplement?',
        content: `Der Rechner stellt negative Zahlen mit Minuszeichen dar, so wie man sie von Hand schreibt: −13 ist ${shown(neg13, 'hex')} hexadezimal und ${shown(neg13, 'binary')} binär. Computer speichern ganze Zahlen dagegen meist im Zweierkomplement mit fester Bitbreite. Bei 8 Bit rechnet man dafür 256 − 13 = 243 und wandelt diese Zahl um:\n\n- −13 → 243 → ${shown(zk13, 'binary')} (Hex ${shown(zk13, 'hex')})\n- −1 → 255 → ${shown(zk1, 'binary')} (Hex ${shown(zk1, 'hex')})\n- −128 → 128 → ${shown(zk128, 'binary')} (Hex ${shown(zk128, 'hex')})\n\nAm höchsten Bit erkennen Sie das Vorzeichen: Ist es 1, ist die Zahl negativ. Bei 16 oder 32 Bit nehmen Sie statt 256 die Zahl 65.536 bzw. 4.294.967.296. Wenn ein Programm F3 als −13 anzeigt, ist das also kein Rechenfehler, sondern eine andere Darstellung.\n\nWelche Zahlen in eine Bitbreite passen, zeigt die Übersicht. Ohne Vorzeichen reicht der Bereich von 0 bis 2^n − 1, mit Vorzeichen von −2^(n−1) bis 2^(n−1) − 1:\n\n${table(['Bitbreite', 'ohne Vorzeichen', 'Höchstwert in Hex', 'mit Vorzeichen (Zweierkomplement)'], bitRows)}`,
      },
    ],
  },
};
