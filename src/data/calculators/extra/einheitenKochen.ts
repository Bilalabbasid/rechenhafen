import { CalculatorDefinition, CalculationResult } from '@/types/calculator';
import { formatMeasure, formatCurrency, formatPercent } from '@/lib/formatters';
import { calculateZollCmConversion, calculateTimeConversion } from '@/lib/calculators/einheiten';

/** Display label for a unit id in result sentences ("kmh" → "km/h"), instead of upper-casing the id. */
const UNIT_LABELS: Record<string, string> = { kg: 'kg', g: 'g', mg: 'mg', t: 't', lbs: 'lb', oz: 'oz', bar: 'bar', psi: 'PSI', pa: 'Pa', hpa: 'hPa', mpa: 'MPa', torr: 'Torr', kmh: 'km/h', ms: 'm/s', mph: 'mph', kn: 'Knoten', mach: 'Mach', l: 'Liter', ml: 'ml', m3: 'm³', usgal: 'US-Gallonen', ukgal: 'UK-Gallonen', floz: 'fl oz', ha: 'ha', m2: 'm²', km2: 'km²', a: 'Ar', acre: 'Acres', sqft: 'sq ft', kwh: 'kWh', j: 'J', kj: 'kJ', mj: 'MJ', kcal: 'kcal', btu: 'BTU', ps: 'PS', kw: 'kW', w: 'W', hp: 'hp', gb: 'GB', mb: 'MB', tb: 'TB', gib: 'GiB', byte: 'Byte', nm: 'Nm', ftlb: 'ft-lb', inlb: 'in-lb', kpm: 'kpm', n: 'N', mn: 'MN', kp: 'kp', lbf: 'lbf', l100km: 'l/100 km', usmpg: 'MPG (US)', ukmpg: 'MPG (UK)', kml: 'km/l', gcm3: 'g/cm³', kgm3: 'kg/m³', lbcuft: 'lb/cu ft', lbcuin: 'lb/cu in', msv: 'mSv', usv: 'µSv', sv: 'Sv', rem: 'rem', mpas: 'mPa·s', pas: 'Pa·s', cp: 'cP', poise: 'P' };
const unitLabel = (unit: unknown): string => UNIT_LABELS[String(unit ?? '')] ?? String(unit ?? '');


// ---------------------------------------------------------------------------
// Gemeinsame Annahmen für Berechnung UND Kurzreferenz-Tabellen.
// Die Tabellen werden aus denselben Werten erzeugt wie das Rechnerergebnis,
// damit Seitentext und Rechner nicht auseinanderlaufen.
// ---------------------------------------------------------------------------

// Nudel-Rechner: Quellfaktoren und Portionsrichtwerte (g Rohgewicht p.P.)
const PASTA_FACTORS = { aldente: 2.3, soft: 2.5, fresh: 1.5 } as const;
const PASTA_PORTIONS_G = {
  dry: { mainDish: 110, bigHunger: 150, sideDish: 70, kids: 55 },
  fresh: { mainDish: 150, bigHunger: 200, sideDish: 100, kids: 80 },
} as const;
const pastaCookedG = (rawG: number, factor: number) => Math.round(rawG * factor);
const pastaWaterL = (rawG: number) => Number(((rawG / 100) * 1.0).toFixed(1));
const fmtFactor = (f: number) => f.toFixed(1).replace('.', ',');

function buildPastaQuickReference(): string {
  const meals: Array<[string, keyof typeof PASTA_PORTIONS_G.dry]> = [
    ['Hauptgericht', 'mainDish'],
    ['Großer Hunger', 'bigHunger'],
    ['Beilage / Vorspeise', 'sideDish'],
    ['Kinderportion', 'kids'],
  ];
  const dryF = PASTA_FACTORS.aldente;
  const freshF = PASTA_FACTORS.fresh;
  const perPerson = meals
    .map(([label, key]) => {
      const d = PASTA_PORTIONS_G.dry[key];
      const f = PASTA_PORTIONS_G.fresh[key];
      return `| ${label} | ${d} g → ca. ${formatMeasure(pastaCookedG(d, dryF), 0)} g | ${f} g → ca. ${formatMeasure(pastaCookedG(f, freshF), 0)} g |`;
    })
    .join('\n');
  const groups = [2, 4, 6, 8]
    .map((p) => {
      const d = p * PASTA_PORTIONS_G.dry.mainDish;
      const f = p * PASTA_PORTIONS_G.fresh.mainDish;
      return `| ${p} Personen | ${formatMeasure(d, 0)} g → ca. ${formatMeasure(pastaCookedG(d, dryF), 0)} g | ${formatMeasure(f, 0)} g → ca. ${formatMeasure(pastaCookedG(f, freshF), 0)} g |`;
    })
    .join('\n');
  const dMain = PASTA_PORTIONS_G.dry.mainDish;
  const fMain = PASTA_PORTIONS_G.fresh.mainDish;
  return [
    `**Getrocknete Nudeln** (Hartweizen, ca. 12 % Restfeuchte) quellen beim Kochen stark auf – der Rechner nutzt al dente Faktor ${fmtFactor(dryF)}. **Frische Pasta** aus dem Kühlregal enthält bereits Wasser und quillt nur mit Faktor ${fmtFactor(freshF)}. Deshalb verwendet der Rechner für frische Pasta höhere Rohgewichte pro Person. Alle Portionsgrößen sind Richtwerte; Hunger, Sauce und Beilagen verändern die passende Menge.`,
    `| Portion pro Person | Trockennudeln (roh → gekocht) | Frische Pasta (roh → gekocht) |\n| --- | --- | --- |\n${perPerson}`,
    `Die Spalten sind getrennte Portionsrichtwerte, kein identisches Gekochtgewicht: ${dMain} g Trockennudeln ergeben ca. ${pastaCookedG(dMain, dryF)} g, ${fMain} g frische Pasta ca. ${pastaCookedG(fMain, freshF)} g.`,
    `**Hauptgericht für mehrere Personen** (${dMain} g trocken bzw. ${fMain} g frisch pro Person):`,
    `| Personen | Trockennudeln (roh → gekocht) | Frische Pasta (roh → gekocht) |\n| --- | --- | --- |\n${groups}`,
    `**Roh ↔ gekocht:** 100 g Trockennudeln ergeben ca. ${pastaCookedG(100, dryF)} g gekocht; für 100 g gekochte Nudeln brauchen Sie ca. ${Math.round(100 / dryF)} g trocken. Bei frischer Pasta: 100 g roh ≈ ${pastaCookedG(100, freshF)} g gekocht. Im Rechner können Sie Personenzahl, Portionsgröße und Quellfaktor frei anpassen.`,
  ].join('\n\n');
}

function buildPastaConversionTable(): string {
  const rows: Array<[number, string]> = [
    [50, 'kleine Kinderportion'],
    [70, 'Vorspeise / Beilage'],
    [100, 'leichtes Hauptgericht'],
    [110, 'Standard-Hauptgericht'],
    [125, 'herzhaftes Hauptgericht'],
    [150, 'großer Hunger / Sportler'],
    [250, 'halbes Standardpaket'],
    [500, '1 volles Nudelpaket'],
  ];
  const f = PASTA_FACTORS.aldente;
  const lines = rows
    .map(([g, note]) => {
      const water = pastaWaterL(g);
      return `- **${g} g trocken:** ca. ${formatMeasure(pastaCookedG(g, f), 0)} g gekocht (${formatMeasure(water, 1, 1)} l Wasser, ${Math.round(water * 10)} g Salz – ${note})`;
    })
    .join('\n');
  return `Die folgende Übersicht zeigt das gekochte Serviergewicht sowie die benötigte Kochwassermenge für gängige Trockennudelmengen bei Standard-Hartweizen:\n\n${lines}`;
}

// Zucker-Ersatz-Rechner: angenommene Süßkraft von reinem Erythrit (Haushaltszucker = 100 %)
const ERYTHRIT_SWEETNESS = 0.70;
const erythritToSugarG = (erythritG: number) => (erythritG === 0 ? 0 : Math.round(erythritG * ERYTHRIT_SWEETNESS));
const sugarToErythritG = (sugarG: number) => Math.round(sugarG / ERYTHRIT_SWEETNESS);

function buildErythritQuickReference(): string {
  const eryRows = [20, 50, 60, 80, 100, 120, 125, 150, 200]
    .map((g) => {
      const exact = g * ERYTHRIT_SWEETNESS;
      const rounded = erythritToSugarG(g);
      const exactNote = Number.isInteger(Math.round(exact * 100) / 100) ? '' : ` (rechnerisch ${formatMeasure(exact, 2)} g)`;
      return `| ${g} g Erythrit | ${rounded} g Zucker${exactNote} |`;
    })
    .join('\n');
  const sugarRows = [50, 100, 120, 150, 200, 250]
    .map((g) => `| ${g} g Zucker | ${sugarToErythritG(g)} g Erythrit (rechnerisch ${formatMeasure(g / ERYTHRIT_SWEETNESS, 2, 2)} g) |`)
    .join('\n');
  const pct = Math.round(ERYTHRIT_SWEETNESS * 100);
  return [
    `Die Tabellen nutzen dieselbe Annahme wie der Rechner: Reines Erythrit hat ca. ${pct} % der Süßkraft von Haushaltszucker. **Erythrit → Zucker:** Erythrit × ${formatMeasure(ERYTHRIT_SWEETNESS, 2, 2)}. **Zucker → Erythrit:** Zucker ÷ ${formatMeasure(ERYTHRIT_SWEETNESS, 2, 2)}. Der Rechner rundet auf ganze Gramm.`,
    `**Wie viel Zucker entspricht Erythrit?**`,
    `| Erythrit | entspricht an Süße ca. |\n| --- | --- |\n${eryRows}`,
    `**Wie viel Erythrit ersetzt Zucker?**`,
    `| Zucker im Rezept | benötigtes Erythrit ca. |\n| --- | --- |\n${sugarRows}`,
    `*Die Werte vergleichen nur die Süße. Volumen, Feuchtigkeit, Bräunung und Bindung im Teig können sich mit Erythrit verändern – bei Mischprodukten (z. B. Erythrit mit Stevia) gelten die Angaben auf der Packung.*`,
  ].join('\n\n');
}

// Marmeladen-Rechner: Gelierzucker-Verhältnis Frucht : Gelierzucker
const JAM_SUGAR_FACTORS: Record<string, number> = { '1_1': 1.0, '2_1': 0.5, '3_1': 1 / 3 };
const jamSugarG = (fruitG: number, ratio: string) => Math.round(fruitG * (JAM_SUGAR_FACTORS[ratio] ?? 0.5));

function buildJamRatioReference(): string {
  const rows = [500, 750, 1000, 1500, 2000]
    .map((g) => `| ${formatMeasure(g, 0)} g | ${formatMeasure(jamSugarG(g, '1_1'), 0)} g | ${formatMeasure(jamSugarG(g, '2_1'), 0)} g | ${formatMeasure(jamSugarG(g, '3_1'), 0)} g |`)
    .join('\n');
  return [
    'Die Zahl auf der Gelierzucker-Packung beschreibt das Gewichtsverhältnis **Frucht : Gelierzucker**. Der Rechner teilt das Fruchtgewicht deshalb durch die erste Zahl des Verhältnisses:',
    `- **1:1** – 1 Teil Frucht auf 1 Teil Gelierzucker: 1.000 g Frucht → ${formatMeasure(jamSugarG(1000, '1_1'), 0)} g Gelierzucker\n- **2:1** – 2 Teile Frucht auf 1 Teil Gelierzucker: 1.000 g Frucht → ${jamSugarG(1000, '2_1')} g Gelierzucker\n- **3:1** – 3 Teile Frucht auf 1 Teil Gelierzucker: 1.500 g Frucht → ${jamSugarG(1500, '3_1')} g Gelierzucker (1.000 g Frucht → ca. ${jamSugarG(1000, '3_1')} g)`,
    '**Benötigter Gelierzucker je Verhältnis:**',
    `| Früchte | 1:1 | 2:1 | 3:1 |\n| --- | --- | --- | --- |\n${rows}`,
    'Je höher die erste Zahl, desto weniger Zucker kommt ins Glas. Damit die Masse trotzdem fest wird, enthalten 2:1- und 3:1-Gelierzucker anteilig mehr Geliermittel. Produkte unterscheiden sich in Zusammensetzung, Kochzeit und Zitronensäureanteil – richten Sie sich beim Kochen zusätzlich nach der Anleitung auf Ihrer Packung.',
  ].join('\n\n');
}

// ---------------------------------------------------------------------------
// Zahlensysteme-Umrechner (binaer-hex-dezimal-umrechner)
// Eingabe in Basis 2, 8, 10 oder 16, Rechnen mit Hex-/Binärzahlen und
// Hex-Farbcode ↔ RGB. BigInt sorgt für exakte Ergebnisse bis 256 Bit.
// ---------------------------------------------------------------------------
const NUMBER_BASES: Record<string, { base: number; name: string; prefix: string; pattern: RegExp; allowed: string }> = {
  '2': { base: 2, name: 'Binärsystem', prefix: '0b', pattern: /^[01]+$/, allowed: '0 und 1' },
  '8': { base: 8, name: 'Oktalsystem', prefix: '0o', pattern: /^[0-7]+$/, allowed: '0 bis 7' },
  '10': { base: 10, name: 'Dezimalsystem', prefix: '', pattern: /^[0-9]+$/, allowed: '0 bis 9' },
  '16': { base: 16, name: 'Hexadezimalsystem', prefix: '0x', pattern: /^[0-9A-F]+$/, allowed: '0 bis 9 und A bis F' },
};
const MAX_INPUT_BITS = BigInt(256);
const MAX_INPUT_VALUE = BigInt(1) << MAX_INPUT_BITS;

function parseBaseInteger(raw: unknown, baseKey: string, fieldName: string): { value: bigint } | { error: string } {
  const spec = NUMBER_BASES[baseKey] ?? NUMBER_BASES['10'];
  let s = raw === undefined || raw === null ? '' : String(raw).trim().replace(/[\s_]/g, '');
  if (s === '') return { error: `Bitte geben Sie ${fieldName} ein.` };
  let negative = false;
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  s = s.toUpperCase();
  if (spec.prefix && s.startsWith(spec.prefix.toUpperCase()) && s.length > 2) s = s.slice(2);
  if (spec.base === 16 && s.startsWith('#')) s = s.slice(1);
  if (s === '') return { error: `Bitte geben Sie ${fieldName} ein.` };
  if (!spec.pattern.test(s)) {
    const bad = [...s].find((ch) => !spec.pattern.test(ch)) ?? s[0];
    return { error: `Ungültige Ziffer „${bad}“ im ${spec.name}. Erlaubt sind ${spec.allowed}.` };
  }
  const prefix = spec.base === 10 ? '' : spec.prefix;
  let value = BigInt(prefix + s);
  if (value >= MAX_INPUT_VALUE) return { error: 'Die Zahl ist zu groß. Der Rechner verarbeitet Zahlen bis 256 Bit (64 Hex-Stellen).' };
  if (negative) value = -value;
  return { value };
}

function groupDecimal(v: bigint): string {
  const neg = v < BigInt(0);
  const digits = (neg ? -v : v).toString(10).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '−' : '') + digits;
}

function formatInBase(v: bigint, base: number): string {
  const neg = v < BigInt(0);
  const abs = neg ? -v : v;
  let out: string;
  if (base === 2) {
    const bin = abs.toString(2);
    out = bin.padStart(Math.ceil(bin.length / 4) * 4, '0').match(/.{1,4}/g)!.join(' ');
  } else if (base === 10) {
    out = groupDecimal(abs);
  } else {
    out = abs.toString(base).toUpperCase();
  }
  return (neg ? '−' : '') + out;
}

function baseItems(v: bigint, skipBase?: number) {
  const items = [
    { id: 'decimal', base: 10, label: 'Dezimal (Basis 10)' },
    { id: 'hex', base: 16, label: 'Hexadezimal (Basis 16)' },
    { id: 'binary', base: 2, label: 'Binär / Dual (Basis 2)' },
    { id: 'octal', base: 8, label: 'Oktal (Basis 8)' },
  ];
  return items
    .filter((it) => it.base !== skipBase)
    .map((it) => ({ id: it.id, label: it.label, value: Number(v), formattedValue: formatInBase(v, it.base) }));
}

const BASE_ERROR_RESULT = (error: string) => ({
  primary: { id: 'result', label: 'Ergebnis', value: 0, formattedValue: '–' },
  secondary: [],
  error,
});

function calculateNumberSystems(inputs: Record<string, any>): CalculationResult {
  const mode = String(inputs.mode ?? 'convert');

  if (mode === 'color') {
    const raw = String(inputs.colorValue ?? '#FF8000').trim();
    if (raw === '') return BASE_ERROR_RESULT('Bitte geben Sie einen Farbcode ein, z. B. #FF8000 oder 255, 128, 0.');
    let r: number, g: number, b: number;
    let inputWasHex: boolean;
    const hexMatch = raw.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    const rgbMatch = raw.match(/^(?:rgb\s*\(\s*)?(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*[,;\s]\s*(\d{1,3})\s*\)?$/i);
    if (hexMatch) {
      let h = hexMatch[1].toUpperCase();
      if (h.length === 3) h = h.split('').map((c) => c + c).join('');
      r = parseInt(h.slice(0, 2), 16);
      g = parseInt(h.slice(2, 4), 16);
      b = parseInt(h.slice(4, 6), 16);
      inputWasHex = true;
    } else if (rgbMatch) {
      [r, g, b] = [rgbMatch[1], rgbMatch[2], rgbMatch[3]].map((x) => parseInt(x, 10));
      if (r > 255 || g > 255 || b > 255) return BASE_ERROR_RESULT('RGB-Werte müssen zwischen 0 und 255 liegen.');
      inputWasHex = false;
    } else {
      return BASE_ERROR_RESULT('Unbekanntes Farbformat. Erlaubt sind Hex-Codes wie #FF8000 oder #F80 und RGB-Werte wie 255, 128, 0.');
    }
    const pair = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');
    const hexCode = `#${pair(r)}${pair(g)}${pair(b)}`;
    const rgbText = `rgb(${r}, ${g}, ${b})`;
    const colorInt = r * 65536 + g * 256 + b;
    const text = `Der Farbcode ${hexCode} entspricht ${rgbText}: Rot ${r} (${pair(r)}), Grün ${g} (${pair(g)}), Blau ${b} (${pair(b)}).`;
    return {
      primary: inputWasHex
        ? { id: 'rgb', label: 'RGB-Wert', value: colorInt, formattedValue: rgbText, highlight: true }
        : { id: 'hexColor', label: 'Hex-Farbcode', value: colorInt, formattedValue: hexCode, highlight: true },
      secondary: [
        inputWasHex
          ? { id: 'hexColor', label: 'Hex-Farbcode (6-stellig)', value: colorInt, formattedValue: hexCode }
          : { id: 'rgb', label: 'RGB-Wert', value: colorInt, formattedValue: rgbText },
        { id: 'red', label: 'Rot', value: r, formattedValue: `${r} (Hex ${pair(r)})` },
        { id: 'green', label: 'Grün', value: g, formattedValue: `${g} (Hex ${pair(g)})` },
        { id: 'blue', label: 'Blau', value: b, formattedValue: `${b} (Hex ${pair(b)})` },
        { id: 'colorDecimal', label: 'Farbwert als Dezimalzahl', value: colorInt, formattedValue: groupDecimal(BigInt(colorInt)) },
      ],
      summaryText: text,
      directAnswer: text,
      calculationSteps: [
        `${pair(r)} = ${r}, ${pair(g)} = ${g}, ${pair(b)} = ${b} (je zwei Hex-Stellen pro Farbkanal)`,
        `Beispiel Rot: ${parseInt(pair(r)[0], 16)} × 16 + ${parseInt(pair(r)[1], 16)} = ${r}`,
      ],
    };
  }

  if (mode === 'arithmetic') {
    const baseKey = String(inputs.arithBase ?? '16');
    const spec = NUMBER_BASES[baseKey] ?? NUMBER_BASES['16'];
    const a = parseBaseInteger(inputs.numberA ?? 'FF', baseKey, 'die erste Zahl');
    if ('error' in a) return BASE_ERROR_RESULT(a.error);
    const b = parseBaseInteger(inputs.numberB ?? '1A', baseKey, 'die zweite Zahl');
    if ('error' in b) return BASE_ERROR_RESULT(b.error);
    const op = String(inputs.operator ?? 'add');
    const A = a.value;
    const B = b.value;
    const zero = BigInt(0);
    const symbols: Record<string, string> = { add: '+', sub: '−', mul: '×', div: '÷', and: 'AND', or: 'OR', xor: 'XOR' };
    if (!(op in symbols)) return BASE_ERROR_RESULT('Bitte wählen Sie eine Rechenart aus.');
    if ((op === 'and' || op === 'or' || op === 'xor') && (A < zero || B < zero)) {
      return BASE_ERROR_RESULT('Bitoperationen (AND, OR, XOR) sind nur für nicht-negative Zahlen möglich.');
    }
    if (op === 'div' && B === zero) return BASE_ERROR_RESULT('Division durch 0 ist nicht möglich.');
    let result: bigint;
    let remainder: bigint | null = null;
    switch (op) {
      case 'add': result = A + B; break;
      case 'sub': result = A - B; break;
      case 'mul': result = A * B; break;
      case 'div': result = A / B; remainder = A % B; break;
      case 'and': result = A & B; break;
      case 'or': result = A | B; break;
      default: result = A ^ B;
    }
    const fa = formatInBase(A, spec.base);
    const fb = formatInBase(B, spec.base);
    const fr = formatInBase(result, spec.base);
    const remText = remainder !== null && remainder !== zero ? ` Rest ${formatInBase(remainder, spec.base)}` : '';
    const text = `${fa} ${symbols[op]} ${fb} = ${fr}${remText} (${spec.name}). Dezimal: ${groupDecimal(A)} ${symbols[op]} ${groupDecimal(B)} = ${groupDecimal(result)}${remainder !== null && remainder !== zero ? ` Rest ${groupDecimal(remainder)}` : ''}.`;
    const secondary = [
      ...baseItems(result, spec.base).map((it) => ({ ...it, label: `Ergebnis ${it.label}` })),
      { id: 'operandsDecimal', label: 'Rechnung im Dezimalsystem', value: Number(result), formattedValue: `${groupDecimal(A)} ${symbols[op]} ${groupDecimal(B)} = ${groupDecimal(result)}` },
    ];
    if (remainder !== null) {
      secondary.push({ id: 'remainder', label: 'Rest der ganzzahligen Division', value: Number(remainder), formattedValue: `${formatInBase(remainder, spec.base)} (dezimal ${groupDecimal(remainder)})` });
    }
    return {
      primary: { id: 'result', label: `Ergebnis (${spec.name})`, value: Number(result), formattedValue: fr + remText, highlight: true },
      secondary,
      summaryText: text,
      directAnswer: text,
      calculationSteps: [
        `${fa} = ${groupDecimal(A)} (dezimal), ${fb} = ${groupDecimal(B)} (dezimal)`,
        `${groupDecimal(A)} ${symbols[op]} ${groupDecimal(B)} = ${groupDecimal(result)}${remainder !== null && remainder !== zero ? ` Rest ${groupDecimal(remainder)}` : ''}`,
        `${groupDecimal(result)} im ${spec.name}: ${fr}`,
      ],
    };
  }

  // Umrechnen (Standard)
  const baseKey = inputs.numberValue === undefined && inputs.decimalNumber !== undefined ? '10' : String(inputs.inputBase ?? '10');
  const spec = NUMBER_BASES[baseKey] ?? NUMBER_BASES['10'];
  const rawValue = inputs.numberValue !== undefined ? inputs.numberValue : inputs.decimalNumber !== undefined ? inputs.decimalNumber : '255';
  const parsed = parseBaseInteger(rawValue, String(spec.base), 'eine Zahl');
  if ('error' in parsed) return BASE_ERROR_RESULT(parsed.error);
  const v = parsed.value;
  const abs = v < BigInt(0) ? -v : v;
  const bits = abs === BigInt(0) ? 1 : abs.toString(2).length;
  const primaryBase = spec.base === 10 ? 16 : 10;
  const primaryLabel = primaryBase === 16 ? 'Hexadezimal (Basis 16)' : 'Dezimal (Basis 10)';
  const text = `${formatInBase(v, spec.base)} (${spec.name}) = ${formatInBase(v, 10)} dezimal = ${formatInBase(v, 16)} hexadezimal = ${formatInBase(v, 2)} binär = ${formatInBase(v, 8)} oktal.`;
  return {
    primary: { id: primaryBase === 16 ? 'hex' : 'decimal', label: primaryLabel, value: Number(v), formattedValue: formatInBase(v, primaryBase), highlight: true },
    secondary: [
      ...baseItems(v, primaryBase),
      { id: 'bitsCount', label: 'Benötigte Bits', value: bits, formattedValue: `${bits} Bit (${Math.ceil(bits / 8)} Byte)` },
    ],
    summaryText: text,
    directAnswer: text,
    qualifications: v < BigInt(0) ? ['Negative Zahlen werden mit Vorzeichen dargestellt, nicht im Zweierkomplement.'] : undefined,
    calculationSteps: spec.base === 10
      ? [`${groupDecimal(v)} wiederholt durch 16 teilen, die Reste von unten nach oben gelesen ergeben ${formatInBase(v, 16)}`]
      : [`Jede Stelle mit ihrer Stellenwert-Potenz von ${spec.base} multiplizieren und addieren: ${formatInBase(v, spec.base)} = ${groupDecimal(v)}`],
  };
}

// ---------------------------------------------------------------------------
// Küchenmaße (essloeffel-teeloeffel-gramm-rechner)
// Löffelgewichte je Zutat sowie Dichten (g/ml) für Gramm ↔ Milliliter.
// Die Dichten stammen aus dem bisherigen Gramm-in-ml-Rechner.
// ---------------------------------------------------------------------------
const SPOON_WEIGHTS_G: Record<string, { name: string; elLevel: number; elHeaped: number; tlLevel: number; tlHeaped: number }> = {
  sugar: { name: 'Zucker', elLevel: 15, elHeaped: 20, tlLevel: 5, tlHeaped: 8 },
  flour: { name: 'Weizenmehl', elLevel: 10, elHeaped: 15, tlLevel: 3.5, tlHeaped: 6 },
  salt: { name: 'Salz', elLevel: 18, elHeaped: 22, tlLevel: 6, tlHeaped: 9 },
  oil: { name: 'Öl', elLevel: 14, elHeaped: 14, tlLevel: 4.5, tlHeaped: 4.5 },
  butter: { name: 'Butter (weich)', elLevel: 15, elHeaped: 20, tlLevel: 5, tlHeaped: 8 },
  honey: { name: 'Honig', elLevel: 20, elHeaped: 25, tlLevel: 7, tlHeaped: 10 },
  bakingPowder: { name: 'Backpulver / Natron', elLevel: 12, elHeaped: 16, tlLevel: 4, tlHeaped: 6 },
  cocoa: { name: 'Kakaopulver', elLevel: 8, elHeaped: 12, tlLevel: 3, tlHeaped: 5 },
};

const KITCHEN_DENSITIES: Record<string, { name: string; density: number }> = {
  water: { name: 'Wasser', density: 1.0 },
  milk: { name: 'Milch', density: 1.03 },
  oil: { name: 'Speiseöl / Olivenöl', density: 0.92 },
  butter: { name: 'Butter (geschmolzen)', density: 0.91 },
  honey: { name: 'Honig / Sirup', density: 1.42 },
  flour: { name: 'Weizenmehl', density: 0.53 },
  sugar: { name: 'Zucker', density: 0.85 },
  icingSugar: { name: 'Puderzucker', density: 0.55 },
  rice: { name: 'Reis (ungekocht)', density: 0.85 },
  oats: { name: 'Haferflocken', density: 0.45 },
};

const SPOON_TYPE_NAMES: Record<string, string> = {
  elLevel: 'gestrichene Esslöffel',
  elHeaped: 'gehäufte Esslöffel',
  tlLevel: 'gestrichene Teelöffel',
  tlHeaped: 'gehäufte Teelöffel',
};

function buildSpoonWeightTable(): string {
  const rows = Object.values(SPOON_WEIGHTS_G)
    .map((w) => `| ${w.name} | ${formatMeasure(w.elLevel, 1)} g | ${formatMeasure(w.elHeaped, 1)} g | ${formatMeasure(w.tlLevel, 1)} g | ${formatMeasure(w.tlHeaped, 1)} g |`)
    .join('\n');
  return `| Zutat | 1 EL gestrichen | 1 EL gehäuft | 1 TL gestrichen | 1 TL gehäuft |\n| --- | --- | --- | --- | --- |\n${rows}`;
}

function buildDensityTable(): string {
  const rows = Object.values(KITCHEN_DENSITIES)
    .map((d) => `| ${d.name} | ${formatMeasure(d.density, 2)} g/ml | ${formatMeasure(100 / d.density, 0)} ml | ${formatMeasure(100 * d.density, 0)} g |`)
    .join('\n');
  return `| Zutat | Dichte | 100 g entsprechen | 100 ml wiegen |\n| --- | --- | --- | --- |\n${rows}`;
}

function calculateKitchenMeasures(inputs: Record<string, any>): CalculationResult {
  const mode = String(inputs.mode ?? 'spoons');
  const readAmount = (raw: unknown, fallback: number): number | null => {
    if (raw === undefined || raw === null) return fallback;
    const s = String(raw).trim().replace(',', '.');
    return s === '' ? null : Number(s);
  };
  const fail = (id: string, error: string): CalculationResult => ({
    primary: { id, label: 'Ergebnis', value: 0, formattedValue: '–' },
    secondary: [],
    error,
  });

  if (mode === 'gramsToMl' || mode === 'mlToGrams') {
    const key = String(inputs.densityIngredient ?? 'flour');
    const ing = KITCHEN_DENSITIES[key];
    if (!ing) return fail(mode === 'gramsToMl' ? 'volumeMl' : 'grams', 'Bitte wählen Sie eine Zutat aus der Liste aus.');
    if (mode === 'gramsToMl') {
      const grams = readAmount(inputs.amountGrams, 200);
      if (grams === null) return fail('volumeMl', 'Bitte geben Sie das Gewicht in Gramm ein.');
      if (!Number.isFinite(grams)) return fail('volumeMl', 'Bitte geben Sie das Gewicht als gültige Zahl ein.');
      if (grams < 0) return fail('volumeMl', 'Das Gewicht darf nicht negativ sein.');
      const ml = grams / ing.density;
      const text = `${formatMeasure(grams, 1)} g ${ing.name} entsprechen bei einer Dichte von ${formatMeasure(ing.density, 2)} g/ml ${formatMeasure(ml, 1)} ml.`;
      return {
        primary: { id: 'volumeMl', label: `Volumen ${ing.name}`, value: ml, formattedValue: `${formatMeasure(ml, 1)} ml`, highlight: true },
        secondary: [
          { id: 'tablespoons', label: 'Entspricht Esslöffeln (je 15 ml)', value: ml / 15, formattedValue: `ca. ${formatMeasure(ml / 15, 1)} EL` },
          { id: 'teaspoons', label: 'Entspricht Teelöffeln (je 5 ml)', value: ml / 5, formattedValue: `ca. ${formatMeasure(ml / 5, 1)} TL` },
          { id: 'liters', label: 'In Litern', value: ml / 1000, formattedValue: `${formatMeasure(ml / 1000, 3)} l` },
          { id: 'densityUsed', label: 'Zugrunde gelegte Dichte', value: ing.density, formattedValue: `${formatMeasure(ing.density, 2)} g/ml` },
        ],
        summaryText: text,
        directAnswer: text,
        calculationSteps: [`${formatMeasure(grams, 1)} g ÷ ${formatMeasure(ing.density, 2)} g/ml = ${formatMeasure(ml, 1)} ml`],
        qualifications: ['Richtwert: Bei Pulvern wie Mehl oder Zucker hängt das Volumen davon ab, wie locker die Zutat im Messbecher liegt. Für genaues Backen ist eine Waage besser.'],
      };
    }
    const ml = readAmount(inputs.amountMl, 250);
    if (ml === null) return fail('grams', 'Bitte geben Sie das Volumen in Millilitern ein.');
    if (!Number.isFinite(ml)) return fail('grams', 'Bitte geben Sie das Volumen als gültige Zahl ein.');
    if (ml < 0) return fail('grams', 'Das Volumen darf nicht negativ sein.');
    const grams = ml * ing.density;
    const text = `${formatMeasure(ml, 1)} ml ${ing.name} wiegen bei einer Dichte von ${formatMeasure(ing.density, 2)} g/ml ${formatMeasure(grams, 1)} g.`;
    return {
      primary: { id: 'grams', label: `Gewicht ${ing.name}`, value: grams, formattedValue: `${formatMeasure(grams, 1)} g`, highlight: true },
      secondary: [
        { id: 'tablespoons', label: 'Volumen in Esslöffeln (je 15 ml)', value: ml / 15, formattedValue: `ca. ${formatMeasure(ml / 15, 1)} EL` },
        { id: 'teaspoons', label: 'Volumen in Teelöffeln (je 5 ml)', value: ml / 5, formattedValue: `ca. ${formatMeasure(ml / 5, 1)} TL` },
        { id: 'kilograms', label: 'In Kilogramm', value: grams / 1000, formattedValue: `${formatMeasure(grams / 1000, 3)} kg` },
        { id: 'densityUsed', label: 'Zugrunde gelegte Dichte', value: ing.density, formattedValue: `${formatMeasure(ing.density, 2)} g/ml` },
      ],
      summaryText: text,
      directAnswer: text,
      calculationSteps: [`${formatMeasure(ml, 1)} ml × ${formatMeasure(ing.density, 2)} g/ml = ${formatMeasure(grams, 1)} g`],
      qualifications: ['Richtwert: Bei Pulvern wie Mehl oder Zucker hängt das Gewicht davon ab, wie locker die Zutat im Messbecher liegt. Für genaues Backen ist eine Waage besser.'],
    };
  }

  // Löffel in Gramm (Standard)
  const count = readAmount(inputs.spoonsCount, 3);
  if (count === null) return fail('grams', 'Bitte geben Sie die Anzahl der Löffel ein.');
  if (!Number.isFinite(count)) return fail('grams', 'Bitte geben Sie die Anzahl der Löffel als gültige Zahl ein.');
  if (count < 0) return fail('grams', 'Die Anzahl der Löffel darf nicht negativ sein.');
  const sType = String(inputs.spoonType ?? 'elLevel');
  const spoonKey = (sType in SPOON_TYPE_NAMES ? sType : 'elLevel') as 'elLevel' | 'elHeaped' | 'tlLevel' | 'tlHeaped';
  const ing = SPOON_WEIGHTS_G[String(inputs.ingredient ?? 'sugar')] ?? SPOON_WEIGHTS_G.sugar;
  const gramPerSpoon = ing[spoonKey];
  const totalGrams = count * gramPerSpoon;
  const isEl = spoonKey.startsWith('el');
  const mlVol = count * (isEl ? 15 : 5);
  const text = `${formatMeasure(count, 2)} ${SPOON_TYPE_NAMES[spoonKey]} ${ing.name} wiegen etwa ${formatMeasure(totalGrams, 1)} g (${formatMeasure(gramPerSpoon, 1)} g pro Löffel).`;
  return {
    primary: { id: 'grams', label: 'Gewicht in Gramm', value: totalGrams, formattedValue: `${formatMeasure(totalGrams, 1)} g`, highlight: true },
    secondary: [
      { id: 'perSpoon', label: 'Gewicht pro Löffel', value: gramPerSpoon, formattedValue: `${formatMeasure(gramPerSpoon, 1)} g` },
      { id: 'mlVol', label: 'Löffelvolumen (gestrichen)', value: mlVol, formattedValue: `${formatMeasure(mlVol, 1)} ml` },
    ],
    summaryText: text,
    directAnswer: text,
    calculationSteps: [`${formatMeasure(count, 2)} × ${formatMeasure(gramPerSpoon, 1)} g = ${formatMeasure(totalGrams, 1)} g`],
    qualifications: ['Richtwerte für haushaltsübliche Löffel. Löffelgröße und Füllhöhe schwanken – für Backrezepte mit wenig Spielraum ist eine Feinwaage genauer.'],
  };
}

export const EXTRA_EINHEITEN_KOCHEN: CalculatorDefinition[] = [
  {
    id: "gewicht-masse-umrechner",
    slug: "gewicht-masse-umrechner",
    name: "Gewicht Umrechner (kg, g, Pfund lbs, Unzen oz & Tonnen)",
    shortName: "Gewicht Umrechner",
    category: "einheiten",
    subcategory: "Masse & Gewicht",
    metaTitle: 'Gewicht Umrechner – kg, Gramm, Pfund (lbs) & Unzen',
    metaDescription: 'Rechnen Sie Gewichte sekundenschnell um zwischen Kilogramm (kg), Gramm (g), Milligramm (mg), Tonnen (t), englischen Pfund (lbs) und Unzen (oz).',
    h1: 'Gewicht Umrechner – kg, g, lbs & oz präzise umrechnen',
    shortDescription: 'Konvertiert Gewichtseinheiten zwischen metrischem und angloamerikanischem System.',
    searchKeywords: ["gewicht umrechner kg in lbs","pfund in kilogramm umrechnen formel","unzen oz in gramm umrechner","tonnen in kilogramm berechnen"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"kg": "kg", "g": "g", "mg": "mg", "t": "t", "lbs": "lbs", "oz": "oz"} },
                "label": "Gewichtswert",
                "type": "number",
                "defaultValue": 10,
                "min": 0.000001,
                "max": 1000000000,
                "step": 0.1,
                "unit": "Masse"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "kg",
                "options": [
                      {
                            "value": "kg",
                            "label": "Kilogramm (kg)"
                      },
                      {
                            "value": "g",
                            "label": "Gramm (g)"
                      },
                      {
                            "value": "mg",
                            "label": "Milligramm (mg)"
                      },
                      {
                            "value": "t",
                            "label": "Tonne (t = 1.000 kg)"
                      },
                      {
                            "value": "lbs",
                            "label": "Englisches Pfund (lb / lbs = 0,45359 kg)"
                      },
                      {
                            "value": "oz",
                            "label": "Unze (oz = 28,3495 g)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Umrechnung auf Basis Kilogramm (kg)
      let kg = val;
      if (unit === 'g') kg = val / 1000;
      else if (unit === 'mg') kg = val / 1000000;
      else if (unit === 't') kg = val * 1000;
      else if (unit === 'lbs') kg = val * 0.45359237;
      else if (unit === 'oz') kg = (val * 28.349523125) / 1000;
      
      const g = kg * 1000;
      const lbs = kg / 0.45359237;
      const oz = (kg * 1000) / 28.349523125;
      const t = kg / 1000;
      
      return {
        primary: { id: 'kg', label: 'Masse in Kilogramm (kg)', value: kg, formattedValue: formatMeasure(kg, 4) + ' kg', highlight: true },
        secondary: [
          { id: 'g', label: 'Gramm (g)', value: g, formattedValue: formatMeasure(g, 2) + ' g' },
          { id: 'lbs', label: 'Englisches Pfund (lbs)', value: lbs, formattedValue: formatMeasure(lbs, 3) + ' lbs' },
          { id: 'oz', label: 'Unzen (oz)', value: oz, formattedValue: formatMeasure(oz, 2) + ' oz' },
          { id: 'tonnes', label: 'Tonnen (t)', value: t, formattedValue: formatMeasure(t, 6) + ' t' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(kg, 3) + ' kg (' + formatMeasure(g, 1) + ' g, ' + formatMeasure(lbs, 2) + ' lbs oder ' + formatMeasure(oz, 1) + ' oz).',
      };
    },
    formula: "1 lb = 0,45359237 kg; 1 oz = 28,3495 g; 1 t = 1.000 kg",
    formulaExplanation: "Das internationale Avoirdupois-Pfund ist seit 1959 völkerrechtlich exakt auf 0,45359237 Kilogramm festgelegt.",
    workedExample: {
          "title": "Beispiel: 150 lbs Körpergewicht in Kilogramm umrechnen",
          "inputValues": [
                {
                      "label": "Gewicht",
                      "value": "150 lbs"
                }
          ],
          "steps": [
                "kg = 150 × 0,453592 = 68,04 kg"
          ],
          "result": "68,04 kg"
    },
    content: {
      intro: 'Dieser Massenkonverter rechnet physikalische Massen zwischen Milligramm, Gramm, Kilogramm, Tonnen sowie dem englischen Pfund (lb) und der Unze (oz) um.',
      details: 'Seit dem International Avoirdupois Agreement gilt: 1 englisches Pfund (Pound lb) = exakt 0,45359237 kg. 1 Unze (Ounce oz) = 1/16 lb ≈ 28,3495 Gramm. Das deutsche Zollpfund des Zollvereins war auf genau 500 g festgelegt; daher stammt das umgangssprachliche Pfund von 500 g, das deutlich schwerer ist als das englische lb.',
    },
    faqs: [
      { question: 'Was ist der Unterschied zwischen einer Feinunze (Troy Ounce) und einer normalen Unze?', answer: 'Gold und Silber werden in Feinunzen (oz. tr.) gehandelt: 1 Feinunze wiegt exakt 31,1034768 Gramm, während eine gewöhnliche Handelsunze nur ca. 28,35 g wiegt.' },
      { question: 'Was ist der physikalische Unterschied zwischen Masse und Gewichtskraft?', answer: 'Die Masse (in kg) ist überall im Universum unveränderlich; die Gewichtskraft (in Newton) hängt von der lokalen Gravitation ab (auf dem Mond wiegt ein Mensch nur 1/6 so viel wie auf der Erde).' },
    ],
    relatedSlugs: ['papierformat-din-rechner', 'laengen-umrechner', 'volumen-umrechner', 'kraft-umrechner', 'dichte-umrechner'],
  },
  {
    id: "druck-umrechner",
    slug: "druck-umrechner",
    name: "Druck Umrechner (bar, PSI, Pascal, hPa, mbar & Torr)",
    shortName: "Druck Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Druck Umrechner – bar, PSI, Pascal & Torr umrechnen',
    metaDescription: 'Rechnen Sie Druckeinheiten exakt um zwischen bar, Millibar (mbar), Pascal (Pa), Hektopascal (hPa), PSI (Pound-force per square inch) und Torr/mmHg.',
    h1: 'Druck Umrechner – bar, PSI, Pascal & mbar sofort umrechnen',
    shortDescription: 'Konvertiert bar, PSI, Pascal, hPa und Torr.',
    searchKeywords: ["druck umrechner bar psi","psi in bar umrechnen formel reifendruck","pascal in bar hpa mbar","bar in torr mmhg rechner"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"bar": "bar", "psi": "PSI", "pa": "Pa", "hpa": "hPa", "mpa": "MPa", "torr": "Torr"} },
                "label": "Druckwert",
                "type": "number",
                "defaultValue": 2.5,
                "min": 0.000001,
                "max": 100000000,
                "step": 0.1,
                "unit": "Druck"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "bar",
                "options": [
                      {
                            "value": "bar",
                            "label": "Bar (bar)"
                      },
                      {
                            "value": "psi",
                            "label": "Pounds per square inch (PSI)"
                      },
                      {
                            "value": "pa",
                            "label": "Pascal (Pa = N/m²)"
                      },
                      {
                            "value": "hpa",
                            "label": "Hektopascal / mbar (hPa)"
                      },
                      {
                            "value": "mpa",
                            "label": "Megapascal (MPa = N/mm²)"
                      },
                      {
                            "value": "torr",
                            "label": "Torr / mmHg"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Pascal (Pa):
      let pa = val * 100000;
      if (unit === 'pa') pa = val;
      else if (unit === 'hpa') pa = val * 100;
      else if (unit === 'mpa') pa = val * 1000000;
      else if (unit === 'psi') pa = val * 6894.757293168;
      else if (unit === 'torr') pa = val * 133.322368421;
      
      const bar = pa / 100000;
      const psi = pa / 6894.757293168;
      const hpa = pa / 100;
      const torr = pa / 133.322368421;
      const mpa = pa / 1000000;
      
      return {
        primary: { id: 'bar', label: 'Druck in Bar (bar)', value: bar, formattedValue: formatMeasure(bar, 4) + ' bar', highlight: true },
        secondary: [
          { id: 'psi', label: 'Pound-force per sq inch (PSI)', value: psi, formattedValue: formatMeasure(psi, 2) + ' PSI' },
          { id: 'hpa', label: 'Hektopascal / Millibar (hPa/mbar)', value: hpa, formattedValue: formatMeasure(hpa, 1) + ' hPa' },
          { id: 'mpa', label: 'Megapascal (MPa = N/mm²)', value: mpa, formattedValue: formatMeasure(mpa, 4) + ' MPa' },
          { id: 'torr', label: 'Torr / mm Quecksilbersäule (mmHg)', value: torr, formattedValue: formatMeasure(torr, 1) + ' Torr' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(bar, 3) + ' bar bzw. ' + formatMeasure(psi, 2) + ' PSI (' + formatMeasure(hpa, 0) + ' hPa).',
      };
    },
    formula: "1 bar = 100.000 Pa = 14,5038 PSI; 1 PSI ≈ 0,068947 bar; 1 bar = 750,06 Torr",
    formulaExplanation: "Ein Bar entspricht annähernd dem durchschnittlichen atmosphärischen Luftdruck der Erde auf Meereshöhe (Standardatmosphäre = 1,01325 bar = 1.013,25 hPa).",
    workedExample: {
          "title": "Beispiel: 32 PSI Autoreifendruck in bar umrechnen",
          "inputValues": [
                {
                      "label": "Reifendruck",
                      "value": "32 PSI"
                }
          ],
          "steps": [
                "bar = 32 / 14,5038 ≈ 2,206 bar"
          ],
          "result": "2,21 bar Reifendruck"
    },
    content: {
      intro: 'Dieser Druckrechner konvertiert Drücke zwischen Pascal (Pa), Hektopascal (hPa), Megapascal (MPa), Bar (bar), Millimeter Quecksilbersäule (mmHg/Torr) und PSI (Pound-force per square inch).',
      details: '1 bar = 100.000 Pascal = 100 kPa = 1.000 hPa (Standardmaß in der Meteorologie). 1 physikalische Standardatmosphäre (1 atm) = 1.013,25 hPa = 760 mmHg. 1 bar ≈ 14,5038 PSI.',
    },
    faqs: [
      { question: 'Welcher Reifendruck ist in PSI angegeben und was entspricht 32 PSI in Bar?', answer: 'Viele US- und Fahrradreifen nutzen PSI: 32 PSI geteilt durch 14,5038 ergibt ca. 2,21 bar Reifendruck.' },
      { question: 'Was bedeutet der Blutdruckwert "120 zu 80" in echten Druckeinheiten?', answer: 'Es handelt sich um Millimeter Quecksilbersäule (mmHg): 120 mmHg entsprechen ca. 160 hPa oder 0,16 bar Druck.' },
    ],
    relatedSlugs: ['dezibel-schalldruck-umrechner', 'viskositaet-umrechner', 'temperatur-umrechner', 'kraft-umrechner', 'geschwindigkeit-umrechner', 'radioaktivitaet-strahlendosis-rechner'],
  },
  {
    id: "geschwindigkeit-umrechner",
    slug: "geschwindigkeit-umrechner",
    name: "Geschwindigkeit Umrechner (km/h, m/s, mph & Knoten)",
    shortName: "Geschwindigkeit Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Geschwindigkeit Umrechner: km/h in m/s, mph & Knoten umrechnen',
    metaDescription: 'Rechnen Sie Geschwindigkeiten präzise um zwischen km/h, Meter pro Sekunde (m/s), Meilen pro Stunde (mph), Seemeilen/Knoten (kn) und Mach mit Formel.',
    h1: 'Geschwindigkeit Umrechner – km/h, m/s, mph & Knoten präzise umrechnen',
    shortDescription: 'Konvertiert km/h in m/s, Meilen pro Stunde und Seemeilen-Knoten.',
    searchKeywords: ["geschwindigkeit umrechnen kmh ms formel", "mph in kmh umrechnen meilen pro stunde", "knoten in kmh seemeilen umrechner", "meter pro sekunde in kmh teilen 3 6", "geschwindigkeit umrechner knoten"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"kmh": "km/h", "ms": "m/s", "mph": "mph", "kn": "kn", "mach": "Mach"} },
                "label": "Geschwindigkeitswert",
                "type": "number",
                "defaultValue": 100,
                "min": 0,
                "max": 100000,
                "step": 1,
                "unit": "Tempo"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "kmh",
                "options": [
                      {
                            "value": "kmh",
                            "label": "Kilometer pro Stunde (km/h)"
                      },
                      {
                            "value": "ms",
                            "label": "Meter pro Sekunde (m/s)"
                      },
                      {
                            "value": "mph",
                            "label": "Meilen pro Stunde (mph)"
                      },
                      {
                            "value": "kn",
                            "label": "Knoten (kn = Seemeilen/h)"
                      },
                      {
                            "value": "mach",
                            "label": "Mach (Schallgeschwindigkeit in Luft ca. 20°C)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis m/s:
      let ms = val / 3.6;
      if (unit === 'ms') ms = val;
      else if (unit === 'mph') ms = val * 0.44704;
      else if (unit === 'kn') ms = (val * 1852) / 3600; // 1 Knoten = 1.852 m pro Stunde (exakt)
      else if (unit === 'mach') ms = val * 343; // Schallgeschwindigkeit bei 20°C Luft
      
      const kmh = ms * 3.6;
      const mph = ms / 0.44704;
      const kn = (ms * 3600) / 1852;
      const mach = ms / 343;
      
      return {
        primary: { id: 'kmh', label: 'Geschwindigkeit in km/h', value: kmh, formattedValue: formatMeasure(kmh, 2) + ' km/h', highlight: true },
        secondary: [
          { id: 'ms', label: 'Meter pro Sekunde (m/s)', value: ms, formattedValue: formatMeasure(ms, 2) + ' m/s' },
          { id: 'mph', label: 'Meilen pro Stunde (mph)', value: mph, formattedValue: formatMeasure(mph, 2) + ' mph' },
          { id: 'kn', label: 'Knoten (Seemeilen/h)', value: kn, formattedValue: formatMeasure(kn, 2) + ' kn' },
          { id: 'mach', label: 'Machzahl (Schallgeschwindigkeit)', value: mach, formattedValue: 'Mach ' + formatMeasure(mach, 3) },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen ' + formatMeasure(kmh, 1) + ' km/h, ' + formatMeasure(ms, 2) + ' m/s, ' + formatMeasure(mph, 1) + ' mph und ' + formatMeasure(kn, 1) + ' Knoten.',
      };
    },
    formula: "km/h = m/s × 3,6; m/s = km/h / 3,6; 1 mph = 1,609344 km/h; 1 Knoten = 1,852 km/h",
    formulaExplanation: "Der Umrechnungsfaktor 3,6 ergibt sich mathematisch exakt aus dem Verhältnis von 3.600 Sekunden pro Stunde und 1.000 Metern pro Kilometer.",
    workedExample: {
          "title": "Beispiel: 60 mph Tempolimit in den USA in km/h",
          "description": "Ein Tempolimit von 60 mph auf US-Highways entspricht multipliziert mit dem Faktor 1,609344 genau 96,56 km/h (bzw. ca. 26,82 m/s).",
          "inputValues": [
                {
                      "label": "Tempo",
                      "value": "60 mph"
                }
          ],
          "steps": [
                "km/h = 60 × 1,609344 = 96,56 km/h"
          ],
          "result": "96,56 km/h"
    },
    content: {
      intro: 'Unser Geschwindigkeitsumrechner konvertiert Tempo-Angaben zwischen den weltweit gängigen Maßeinheiten: Kilometer pro Stunde (km/h), Meter pro Sekunde (m/s), Meilen pro Stunde (mph) sowie nautischen Knoten (kn) und Schallgeschwindigkeit (Mach).',
      details: 'Die wichtigste Umrechnungsregel in der Physik und im Alltag lautet: km/h geteilt durch 3,6 ergibt m/s (z. B. 100 km/h ≈ 27,78 m/s). Der Faktor 3,6 entsteht exakt aus 3.600 Sekunden pro Stunde geteilt durch 1.000 Meter pro Kilometer. Für die Seefahrt und Luftfahrt gilt: 1 Knoten = 1 Seemeile pro Stunde = 1,852 km/h. Für den angloamerikanischen Raum gilt: 1 mph = 1,609344 km/h. Berechnen Sie passende Distanzen mit unserem [Längen-Umrechner](/rechner/laengen-umrechner/) oder Reisezeiten mit unserem [Fahrzeit-Rechner](/rechner/fahrzeit-rechner/).',
    },
    faqs: [
      { question: 'Wie rechnet man km/h im Kopf schnell in m/s um?', answer: 'Teilen Sie die km/h durch 3,6. Als praktische Faustregel für den Kopf: Teilen Sie den km/h-Wert durch 10 und multiplizieren Sie das Ergebnis mit knapp 3 (z. B. 50 km/h / 10 = 5; 5 × 2,8 = 14 m/s, exakt sind es 13,89 m/s).' },
      { question: 'Was entspricht 1 Knoten in km/h?', answer: '1 Knoten (kn) ist definiert als eine Seemeile (1.852 Meter) pro Stunde. Somit entspricht 1 Knoten exakt 1,852 km/h bzw. ca. 0,514 m/s.' },
      { question: 'Wie schnell ist Mach 1 bei normalen Temperaturen?', answer: 'Mach 1 bezeichnet die Schallgeschwindigkeit. In trockener Luft bei 20 °C auf Meereshöhe beträgt die Schallgeschwindigkeit ca. 343 m/s bzw. 1.234,8 km/h.' },
      { question: 'Wie viel km/h sind 70 mph im Großbritannien- oder USA-Urlaub?', answer: '70 mph entsprechen ca. 112,65 km/h. Das ist das Tempolimit auf britischen Autobahnen (Motorways); in den USA legt jeder Bundesstaat seine Höchstgeschwindigkeiten selbst fest, 70 mph sind dort auf vielen Interstates üblich.' },
    ],
    relatedSlugs: ['drehzahl-umfangsgeschwindigkeit-rechner', 'laengen-umrechner', 'zeit-umrechner', 'spritkostenrechner', 'kraftstoffverbrauch-umrechner'],
  },
  {
    id: "volumen-umrechner",
    slug: "volumen-umrechner",
    name: "Volumen Umrechner (Liter, ml, m³, Gallonen & Fluid Ounces)",
    shortName: "Volumen Umrechner",
    category: "einheiten",
    subcategory: "Raummaße & Hohlmaße",
    metaTitle: 'Volumen umrechnen: ml, Liter, m³ & Gallonen',
    metaDescription: '1 m³ = 1.000 Liter, 1 Liter = 1.000 ml: Volumen sofort umrechnen zwischen ml, Liter, m³, US- und UK-Gallonen, fl oz und Kubikfuß.',
    h1: 'Volumen Umrechner – Liter, m³, Gallonen & fl oz berechnen',
    shortDescription: 'Konvertiert Liter, Kubikmeter, Gallonen und flüssige Unzen.',
    searchKeywords: ["volumen umrechner liter m3 gallonen","us gallon in liter umrechnen formel","kubikmeter in liter m3","fluid ounces fl oz in ml"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"l": "l", "ml": "ml", "m3": "m³", "usgal": "US gal", "ukgal": "UK gal", "floz": "fl oz"} },
                "label": "Volumenwert",
                "type": "number",
                "defaultValue": 10,
                "min": 0.000001,
                "max": 1000000000,
                "step": 0.1,
                "unit": "Volumen"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "l",
                "options": [
                      {
                            "value": "l",
                            "label": "Liter (l = dm³)"
                      },
                      {
                            "value": "ml",
                            "label": "Milliliter (ml = cm³)"
                      },
                      {
                            "value": "m3",
                            "label": "Kubikmeter (m³ = 1.000 l)"
                      },
                      {
                            "value": "usgal",
                            "label": "US Gallone (gal ≈ 3,785 l)"
                      },
                      {
                            "value": "ukgal",
                            "label": "UK Gallone imperial (gal ≈ 4,546 l)"
                      },
                      {
                            "value": "floz",
                            "label": "US Fluid Ounce (fl oz ≈ 29,57 ml)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Liter:
      let liters = val;
      if (unit === 'ml') liters = val / 1000;
      else if (unit === 'm3') liters = val * 1000;
      else if (unit === 'usgal') liters = val * 3.785411784;
      else if (unit === 'ukgal') liters = val * 4.54609;
      else if (unit === 'floz') liters = (val * 29.5735295625) / 1000;
      
      const ml = liters * 1000;
      const m3 = liters / 1000;
      const usgal = liters / 3.785411784;
      const ukgal = liters / 4.54609;
      const floz = (liters * 1000) / 29.5735295625;
      
      return {
        primary: { id: 'liters', label: 'Volumen in Litern (l)', value: liters, formattedValue: formatMeasure(liters, 3) + ' Liter', highlight: true },
        secondary: [
          { id: 'm3', label: 'Kubikmeter (m³)', value: m3, formattedValue: formatMeasure(m3, 4) + ' m³' },
          { id: 'ml', label: 'Milliliter (ml)', value: ml, formattedValue: formatMeasure(ml, 1) + ' ml' },
          { id: 'usgal', label: 'US Gallonen (gal)', value: usgal, formattedValue: formatMeasure(usgal, 2) + ' gal' },
          { id: 'floz', label: 'US Fluid Ounces (fl oz)', value: floz, formattedValue: formatMeasure(floz, 1) + ' fl oz' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(liters, 2) + ' Litern (' + formatMeasure(m3, 3) + ' m³ bzw. ' + formatMeasure(usgal, 2) + ' US-Gallonen).',
      };
    },
    formula: "1 m³ = 1.000 l; 1 US gal = 3,78541 l; 1 UK gal = 4,54609 l; 1 US fl oz = 29,5735 ml",
    formulaExplanation: "Ein Liter ist definiert als genau ein Kubikdezimeter (1 dm³ = 0,001 m³).",
    workedExample: {
          "title": "Beispiel: 5 US-Gallonen Benzin in Liter umrechnen",
          "inputValues": [
                {
                      "label": "Volumen",
                      "value": "5 US Gallonen"
                }
          ],
          "steps": [
                "Liter = 5 × 3,78541 = 18,93 Liter"
          ],
          "result": "18,93 Liter"
    },
    content: {
      intro: 'Dieser Raummaß-Konverter rechnet Kubikmeter, Liter, Milliliter sowie amerikanische und britische Gallonen (US gal, UK gal) und US-Flüssigunzen (fl oz) um.',
      details: '1 Kubikmeter (m³) = 1.000 Kubikdezimeter (dm³) = 1.000 Liter. 1 US-Flüssiggallone (Liquid Gallon) = 3,78541 Liter; 1 britische Imperial Gallon = 4,54609 Liter.',
    },
    faqs: [
      { question: 'Wie viel Liter fasst ein US-Öl-Barrel (bbl)?', answer: 'Ein Standard-Rohöl-Barrel fasst exakt 42 US-Gallonen, was genau 158,9873 Litern entspricht.' },
      { question: 'Wie viele Milliliter sind eine amerikanische Flüssigunze (fl. oz.)?', answer: '1 US fluid ounce entspricht ca. 29,57 ml; eine britische Imperial fl oz misst ca. 28,41 ml.' },
    ],
    relatedSlugs: ['gewicht-masse-umrechner', 'laengen-umrechner', 'gramm-in-ml-rechner', 'dichte-umrechner'],
  },
  {
    id: "flaeche-umrechner",
    slug: "flaeche-umrechner",
    name: "Flächen Umrechner (m², km², Hektar ha, Ar & Acres)",
    shortName: "Flächen Umrechner",
    category: "einheiten",
    subcategory: "Geometrische Maße",
    metaTitle: 'Flächen Umrechner – m², Hektar (ha), Ar & Acres',
    metaDescription: 'Rechnen Sie Flächenmaße präzise um zwischen Quadratmetern (m²), Quadratkilometern (km²), Hektar (ha), Ar (a), Acres und Quadratfuß (sq ft).',
    h1: 'Flächen Umrechner – m², Hektar, Ar & Acres sofort umrechnen',
    shortDescription: 'Konvertiert Quadratmeter, Hektar, Ar und angloamerikanische Acres.',
    searchKeywords: ["flaechen umrechner m2 hektar","hektar in quadratmeter umrechnen 10000","ar in m2 umrechner","acre in hektar quadratmeter"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"ha": "ha", "m2": "m²", "km2": "km²", "a": "a", "acre": "ac", "sqft": "ft²"} },
                "label": "Flächenwert",
                "type": "number",
                "defaultValue": 1,
                "min": 0.000001,
                "max": 1000000000,
                "step": 0.1,
                "unit": "Fläche"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "ha",
                "options": [
                      {
                            "value": "ha",
                            "label": "Hektar (ha = 10.000 m²)"
                      },
                      {
                            "value": "m2",
                            "label": "Quadratmeter (m²)"
                      },
                      {
                            "value": "km2",
                            "label": "Quadratkilometer (km²)"
                      },
                      {
                            "value": "a",
                            "label": "Ar (a = 100 m²)"
                      },
                      {
                            "value": "acre",
                            "label": "Acre (ac ≈ 4.046,86 m²)"
                      },
                      {
                            "value": "sqft",
                            "label": "Quadratfuß (sq ft ≈ 0,0929 m²)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis m²:
      let m2 = val * 10000;
      if (unit === 'm2') m2 = val;
      else if (unit === 'km2') m2 = val * 1000000;
      else if (unit === 'a') m2 = val * 100;
      else if (unit === 'acre') m2 = val * 4046.8564224;
      else if (unit === 'sqft') m2 = val * 0.09290304;
      
      const ha = m2 / 10000;
      const km2 = m2 / 1000000;
      const a = m2 / 100;
      const acre = m2 / 4046.8564224;
      const sqft = m2 / 0.09290304;
      
      return {
        primary: { id: 'm2', label: 'Fläche in Quadratmetern (m²)', value: m2, formattedValue: formatMeasure(m2, 2) + ' m²', highlight: true },
        secondary: [
          { id: 'ha', label: 'Hektar (ha)', value: ha, formattedValue: formatMeasure(ha, 4) + ' ha' },
          { id: 'a', label: 'Ar (a)', value: a, formattedValue: formatMeasure(a, 2) + ' a' },
          { id: 'acre', label: 'Acres (ac)', value: acre, formattedValue: formatMeasure(acre, 3) + ' Acres' },
          { id: 'km2', label: 'Quadratkilometer (km²)', value: km2, formattedValue: formatMeasure(km2, 6) + ' km²' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(m2, 1) + ' m² (' + formatMeasure(ha, 2) + ' ha bzw. ' + formatMeasure(acre, 2) + ' Acres).',
      };
    },
    formula: "1 ha = 10.000 m² = 100 Ar; 1 km² = 100 ha = 1.000.000 m²; 1 Acre ≈ 4.046,86 m²",
    formulaExplanation: "Ein Hektar entspricht einem Quadrat von 100 Metern Kantenlänge (100 m × 100 m = 10.000 m²). Ein Fußballfeld hat meist etwa 0,7 Hektar.",
    workedExample: {
          "title": "Beispiel: 2,5 Hektar Ackerland in Quadratmeter umrechnen",
          "inputValues": [
                {
                      "label": "Fläche",
                      "value": "2,5 ha"
                }
          ],
          "steps": [
                "m² = 2,5 × 10.000 = 25.000 m²"
          ],
          "result": "25.000 m²"
    },
    content: {
      intro: 'Dieser Flächenumrechner transformiert Flächenmaße zwischen Quadratmetern, Ar, Hektar, Quadratkilometern sowie angloamerikanischen Acres und Quadratfuß.',
      details: 'Umrechnungsfaktor bei metrischen Flächen ist stets 100: 1 km² = 100 Hektar (ha); 1 ha = 100 Ar (a); 1 a = 100 Quadratmeter (m²). 1 Acre entspricht ca. 4.046,86 m² (ca. 0,405 Hektar).',
    },
    faqs: [
      { question: 'Wie groß ist ein Hektar im Vergleich zu einem Fußballfeld?', answer: 'Ein Hektar misst exakt 10.000 m² (100 × 100 m); ein Standard-FIFA-Fußballfeld (105 × 68 m = 7.140 m²) entspricht ca. 0,71 Hektar.' },
      { question: 'Wie viele Quadratfuß (sq ft) sind ein Quadratmeter?', answer: '1 m² entspricht ca. 10,764 Quadratfuß (oft in US-Immobilienanzeigen als square feet angegeben).' },
    ],
    relatedSlugs: ['papierformat-din-rechner', 'laengen-umrechner', 'volumen-umrechner', 'dachflaeche-rechner'],
  },
  {
    id: "energie-arbeit-umrechner",
    slug: "energie-arbeit-umrechner",
    name: "Energie & Arbeit Umrechner (Joule, kWh, kcal & BTU)",
    shortName: "Energie Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Energie Umrechner – Joule, Kilowattstunden, kcal',
    metaDescription: 'Rechnen Sie Energie und mechanische Arbeit um zwischen Joule (J), Kilojoule (kJ), Kilowattstunden (kWh), Kilokalorien (kcal) und British Thermal Units.',
    h1: 'Energie Umrechner – Joule, kWh, kcal & BTU berechnen',
    shortDescription: 'Konvertiert Joule in kWh, Kilokalorien und BTU.',
    searchKeywords: ["energie umrechner joule kwh formel","kwh in joule megajoule umrechnen","kilokalorien in kwh berechnen heizung","btu in wattstunden joule rechner"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"kwh": "kWh", "j": "J", "kj": "kJ", "mj": "MJ", "kcal": "kcal", "btu": "BTU"} },
                "label": "Energiewert",
                "type": "number",
                "defaultValue": 100,
                "min": 0.000001,
                "max": 100000000000,
                "step": 1,
                "unit": "Energie"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "kwh",
                "options": [
                      {
                            "value": "kwh",
                            "label": "Kilowattstunden (kWh)"
                      },
                      {
                            "value": "j",
                            "label": "Joule (J = Ws = N·m)"
                      },
                      {
                            "value": "kj",
                            "label": "Kilojoule (kJ)"
                      },
                      {
                            "value": "mj",
                            "label": "Megajoule (MJ)"
                      },
                      {
                            "value": "kcal",
                            "label": "Kilokalorien (kcal)"
                      },
                      {
                            "value": "btu",
                            "label": "British Thermal Unit (BTU)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Joule (J): 1 kWh = 3.600.000 J
      let joule = val * 3600000;
      if (unit === 'j') joule = val;
      else if (unit === 'kj') joule = val * 1000;
      else if (unit === 'mj') joule = val * 1000000;
      else if (unit === 'kcal') joule = val * 4184;
      else if (unit === 'btu') joule = val * 1055.05585;
      
      const kwh = joule / 3600000;
      const kj = joule / 1000;
      const mj = joule / 1000000;
      const kcal = joule / 4184;
      const btu = joule / 1055.05585;
      
      return {
        primary: { id: 'kwh', label: 'Energie in Kilowattstunden (kWh)', value: kwh, formattedValue: formatMeasure(kwh, 4) + ' kWh', highlight: true },
        secondary: [
          { id: 'mj', label: 'Megajoule (MJ)', value: mj, formattedValue: formatMeasure(mj, 3) + ' MJ' },
          { id: 'kj', label: 'Kilojoule (kJ)', value: kj, formattedValue: formatMeasure(kj, 1) + ' kJ' },
          { id: 'kcal', label: 'Kilokalorien (kcal)', value: kcal, formattedValue: formatMeasure(kcal, 1) + ' kcal' },
          { id: 'btu', label: 'British Thermal Units (BTU)', value: btu, formattedValue: formatMeasure(btu, 1) + ' BTU' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(kwh, 3) + ' kWh (' + formatMeasure(mj, 2) + ' MJ bzw. ' + formatMeasure(kcal, 0) + ' kcal).',
      };
    },
    formula: "1 kWh = 3,6 MJ = 3.600.000 J; 1 kcal = 4.184 J; 1 BTU ≈ 1.055 J",
    formulaExplanation: "Eine Kilowattstunde entspricht der Energie, die ein Gerät mit einer Leistung von 1.000 Watt genau eine Stunde lang aufnimmt oder abgibt (1.000 W × 3.600 s = 3.600.000 Ws).",
    workedExample: {
          "title": "Beispiel: 2.000 kcal Tagesbedarf in Kilowattstunden (kWh)",
          "inputValues": [
                {
                      "label": "Energie",
                      "value": "2.000 kcal"
                }
          ],
          "steps": [
                "Joule = 2.000 × 4.184 = 8.368.000 J",
                "kWh = 8.368.000 / 3.600.000 = 2,324 kWh"
          ],
          "result": "2,32 kWh (entspricht der Dauerleistung einer 100W-Lampe für fast 24h)"
    },
    content: {
      intro: 'Dieser Energierechner konvertiert Energie, Arbeit und Wärmemengen zwischen Joule (J), Kilojoule (kJ), Megajoule (MJ), Kilowattstunden (kWh), Kilokalorien (kcal) und British Thermal Units (BTU).',
      details: '1 Kilowattstunde (kWh) = 3.600.000 Joule = 3,6 Megajoule (MJ). 1 Kilokalorie (kcal) = 4.184 Joule (thermochemische Kalorie, mit der dieser Rechner arbeitet). 1 BTU ≈ 1.055 Joule.',
    },
    faqs: [
      { question: 'Wie viel Kilowattstunden Energie stecken in 1.000 Kilokalorien Nahrung?', answer: '1.000 kcal entsprechen 4.184.000 Joule, geteilt durch 3.600.000 sind das rund 1,162 Kilowattstunden chemischer Energie.' },
      { question: 'Was ist ein Elektronenvolt (eV)?', answer: 'Eine winzige Energieeinheit der Atom- und Teilchenphysik: 1 eV ≈ 1,602 · 10⁻¹⁹ Joule (die kinetische Energie eines Elektrons beim Durchlaufen von 1 Volt Spannung).' },
    ],
    relatedSlugs: ['radioaktivitaet-strahlendosis-rechner', 'elektrische-ladung-kapazitaet-rechner', 'beleuchtungsstaerke-lux-lumen-rechner', 'leistung-umrechner', 'stromkostenrechner', 'kalorien-rezept-rechner'],
  },
  {
    id: "leistung-umrechner",
    slug: "leistung-umrechner",
    name: "Leistung Umrechner (kW, PS Pferdestärke, Watt & HP)",
    shortName: "Leistung Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Leistung Umrechner – kW in PS, Watt',
    metaDescription: 'Rechnen Sie Motor- und Heizleistung exakt um zwischen Kilowatt (kW), DIN-Pferdestärke (PS), Watt (W) und angloamerikanischen Horsepower (hp).',
    h1: 'Leistung Umrechner – kW in PS & Horsepower präzise umrechnen',
    shortDescription: 'Konvertiert Kilowatt (kW) in Pferdestärken (PS) und Watt.',
    searchKeywords: ["leistung umrechner kw in ps formel 1 36","ps in kw umrechnen auto","horsepower hp in kw rechner","watt in kilowatt pferdestaerke"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"ps": "PS", "kw": "kW", "w": "W", "hp": "hp"} },
                "label": "Leistungswert",
                "type": "number",
                "defaultValue": 150,
                "min": 0.001,
                "max": 10000000,
                "step": 1,
                "unit": "Leistung"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "ps",
                "options": [
                      {
                            "value": "ps",
                            "label": "DIN-Pferdestärke (PS = 0,73549875 kW)"
                      },
                      {
                            "value": "kw",
                            "label": "Kilowatt (kW = 1.000 W)"
                      },
                      {
                            "value": "w",
                            "label": "Watt (W = J/s)"
                      },
                      {
                            "value": "hp",
                            "label": "Mechanical Horsepower imperial (hp ≈ 0,7457 kW)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Kilowatt (kW):
      let kw = val;
      if (unit === 'ps') kw = val * 0.73549875;
      else if (unit === 'w') kw = val / 1000;
      else if (unit === 'hp') kw = val * 0.74569987;
      
      const ps = kw / 0.73549875;
      const w = kw * 1000;
      const hp = kw / 0.74569987;
      
      return {
        primary: { id: 'kw', label: 'Leistung in Kilowatt (kW)', value: kw, formattedValue: formatMeasure(kw, 2) + ' kW', highlight: true },
        secondary: [
          { id: 'ps', label: 'Metrische Pferdestärke (PS)', value: ps, formattedValue: formatMeasure(ps, 1) + ' PS' },
          { id: 'hp', label: 'Mechanical Horsepower (hp)', value: hp, formattedValue: formatMeasure(hp, 1) + ' hp' },
          { id: 'watt', label: 'Watt (W)', value: w, formattedValue: formatMeasure(w, 0) + ' W' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(kw, 2) + ' kW bzw. ' + formatMeasure(ps, 1) + ' PS (' + formatMeasure(hp, 1) + ' hp).',
      };
    },
    formula: "1 kW ≈ 1,35962 PS; 1 PS = 735,49875 Watt; 1 hp ≈ 1,01387 PS",
    formulaExplanation: "1 DIN-PS ist die Leistung, die benötigt wird, um eine Masse von 75 Kilogramm in einer Sekunde gegen die Erdschwere um einen Meter anzuheben (75 kg · 9,80665 m/s² · 1 m = 735,5 Watt).",
    workedExample: {
          "title": "Beispiel: 150 PS Automotor in kW umrechnen",
          "inputValues": [
                {
                      "label": "Leistung",
                      "value": "150 PS"
                }
          ],
          "steps": [
                "kW = 150 × 0,735499 = 110,32 kW"
          ],
          "result": "110,32 kW"
    },
    content: {
      intro: 'Dieser Leistungskonverter rechnet mechanische und elektrische Leistung zwischen Watt (W), Kilowatt (kW) und Pferdestärken (PS / hp) um.',
      details: 'In Deutschland gilt nach DIN 66036: 1 metrische PS = exakt 735,49875 Watt ≈ 0,7355 kW. Umgekehrt entspricht 1 kW rund 1,35962 PS. Die angloamerikanische Mechanical Horsepower (hp) ist mit ca. 745,7 Watt minimal größer.',
    },
    faqs: [
      { question: 'Wie rechnet man kW im Auto-Fahrzeugschein schnell im Kopf in PS um?', answer: 'Multiplizieren Sie die kW-Zahl mit 1,36 (z. B. 110 kW × 1,36 ≈ 150 PS).' },
      { question: 'Was bedeutet die Einheit Gigawatt (GW)?', answer: '1 Gigawatt entspricht 1.000 Megawatt bzw. 1 Milliarde Watt (entspricht der elektrischen Dauerleistung eines typischen Kernkraftwerksblocks).' },
    ],
    relatedSlugs: ['dezibel-schalldruck-umrechner', 'elektrische-ladung-kapazitaet-rechner', 'beleuchtungsstaerke-lux-lumen-rechner', 'energie-arbeit-umrechner', 'drehmoment-umrechner', 'stromkostenrechner'],
  },
  {
    id: "daten-speicher-umrechner",
    slug: "daten-speicher-umrechner",
    name: "Datenspeicher Umrechner (Byte, KB, MB, GB, TB & Kibibyte)",
    shortName: "Datenspeicher Umrechner",
    category: "einheiten",
    subcategory: "Informatik & Digital",
    metaTitle: 'KB in GB umrechnen: Byte, KB, MB, GB & TB (1000 oder 1024)',
    metaDescription: '1 GB = 1.000.000 KB, 1 GiB = 1.048.576 KiB: Speichergrößen sofort umrechnen, dezimal (1.000er) oder binär (1.024er Basis), auch in Bit.',
    h1: 'Datenspeicher Umrechner – Byte, MB, GB & TB präzise umrechnen',
    shortDescription: 'Konvertiert Byte in KB, MB, GB, TB nach Dezimal- und Binärstandard.',
    searchKeywords: ["daten speicher umrechner gigabyte terabyte","gb in mb umrechnen 1024 oder 1000","kibibyte mebibyte gibibyte rechner","byte in bit umrechnen"],
    inputs: [
          {
                "id": "inputValue",
                "label": "Speichergröße",
                "type": "number",
                "defaultValue": 100,
                "min": 0.001,
                "max": 1000000000000,
                "step": 1,
                "unit": "Daten"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "gb",
                "options": [
                      {
                            "value": "gb",
                            "label": "Gigabyte (GB – 10⁹ Byte)"
                      },
                      {
                            "value": "mb",
                            "label": "Megabyte (MB – 10⁶ Byte)"
                      },
                      {
                            "value": "tb",
                            "label": "Terabyte (TB – 10¹² Byte)"
                      },
                      {
                            "value": "gib",
                            "label": "Gibibyte (GiB – 1.024³ Byte / Windows)"
                      },
                      {
                            "value": "byte",
                            "label": "Byte (B)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Bytes:
      let bytes = val * 1000000000;
      if (unit === 'byte') bytes = val;
      else if (unit === 'mb') bytes = val * 1000000;
      else if (unit === 'tb') bytes = val * 1000000000000;
      else if (unit === 'gib') bytes = val * Math.pow(1024, 3);
      
      // Dezimal (SI, Festplattenhersteller):
      const kb = bytes / 1000;
      const mb = bytes / 1000000;
      const gb = bytes / 1000000000;
      const tb = bytes / 1000000000000;
      
      // Binär (IEC, Windows Betriebssystem):
      const mib = bytes / Math.pow(1024, 2);
      const gib = bytes / Math.pow(1024, 3);
      const tib = bytes / Math.pow(1024, 4);
      
      return {
        primary: { id: 'gb', label: 'Gigabyte dezimal (GB)', value: gb, formattedValue: formatMeasure(gb, 3) + ' GB', highlight: true },
        secondary: [
          { id: 'gib', label: 'Gibibyte binär (GiB – echte Windows-Anzeige)', value: gib, formattedValue: formatMeasure(gib, 3) + ' GiB' },
          { id: 'mb', label: 'Megabyte (MB)', value: mb, formattedValue: formatMeasure(mb, 1) + ' MB' },
          { id: 'tb', label: 'Terabyte (TB)', value: tb, formattedValue: formatMeasure(tb, 4) + ' TB' },
          { id: 'bits', label: 'Bits Gesamtanzahl', value: bytes * 8, formattedValue: formatMeasure(bytes * 8, 0) + ' Bits' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen ' + formatMeasure(gb, 2) + ' GB dezimal (Herstellerangabe) bzw. ' + formatMeasure(gib, 2) + ' GiB im Betriebssystem Windows.',
      };
    },
    formula: "Dezimal (SI): 1 GB = 1.000 MB = 10⁹ Byte; Binär (IEC): 1 GiB = 1.024 MiB = 2³⁰ Byte",
    formulaExplanation: "Festplattenhersteller verkaufen Speicher in Dezimal-GB (1 GB = 1.000.000.000 Byte). Windows rechnet jedoch binär in 1.024er-Schritten (GiB), weshalb eine 1-TB-Festplatte unter Windows nur als ca. 931 GB angezeigt wird.",
    workedExample: {
          "title": "Beispiel: Warum zeigt eine 1 TB Festplatte nur 931 GB an?",
          "inputValues": [
                {
                      "label": "Speicher",
                      "value": "1.000 GB"
                }
          ],
          "steps": [
                "Bytes = 1.000.000.000.000 Byte",
                "GiB = 1.000.000.000.000 / 1.024³ = 931,32 GiB"
          ],
          "result": "931,32 GiB nutzbare Kapazität in Windows"
    },
    content: {
      intro: 'Dieser Speichergrößenrechner unterscheidet strikt zwischen binären Präfixen (Kibi-, Mebi-, Gibibyte auf Basis 1024) und dezimalen SI-Präfixen (Kilo-, Mega-, Gigabyte auf Basis 1000).',
      details: 'Festplattenhersteller verkaufen nach Dezimalsystem: 1 TB = 1.000.000.000.000 Byte. Betriebssysteme (Windows) rechnen jedoch binär (1 TiB = 1.024⁴ Byte ≈ 1,0995 · 10¹² Byte). Daher zeigt Windows bei einer 1-TB-Festplatte nur ca. 931 GB an.',
    },
    faqs: [
      { question: 'Was ist der Unterschied zwischen Bit und Byte?', answer: 'Ein Bit ist die kleinste binäre Informationseinheit (0 oder 1); ein Byte besteht aus 8 Bit und kann genau ein ASCII-Schriftzeichen codieren.' },
      { question: 'Was bedeutet GiB vs. GB?', answer: 'GB steht für Gigabyte (10⁹ = 1.000.000.000 Byte nach SI-Standard); GiB steht für Gibibyte (2³⁰ = 1.073.741.824 Byte nach IEC-Norm).' },
    ],
    relatedSlugs: ['datenrate-bandbreite-umrechner', 'binaer-hex-dezimal-umrechner', 'zeit-umrechner'],
  },
  {
    id: "datenrate-bandbreite-umrechner",
    slug: "datenrate-bandbreite-umrechner",
    name: "Datenrate- & Downloadzeit-Rechner (Mbit/s in MB/s & Download-Dauer)",
    shortName: "Downloadzeit-Rechner",
    category: "einheiten",
    subcategory: "Informatik & Digital",
    metaTitle: 'Downloadzeit Rechner – Mbit/s in MB/s umrechnen',
    metaDescription: 'Berechnen Sie die echte Downloadzeit für Spiele, Filme und Backups nach Dateigröße (GB) und verfügbarer Internet-Bandbreite (DSL, Kabel, Glasfaser).',
    h1: 'Downloadzeit Rechner – Wie lange dauert mein Download?',
    shortDescription: 'Berechnet Downloadzeit aus Bandbreite (Mbit/s) und Dateigröße (GB).',
    searchKeywords: ["downloadzeit rechner wie lange dauert download","mbits in mbs umrechnen faktor 8","glasfaser download dauer spiel 100 gb","dsl geschwindigkeit megabyte pro sekunde"],
    inputs: [
          {
                "id": "fileSizeGb",
                "label": "Dateigröße (z. B. Spiel, Film, Update)",
                "type": "number",
                "defaultValue": 50,
                "min": 0.1,
                "max": 10000,
                "step": 1,
                "unit": "GB"
          },
          {
                "id": "bandwidthMbits",
                "label": "Download-Geschwindigkeit (Mbit/s)",
                "type": "select",
                "defaultValue": "100",
                "options": [
                      {
                            "value": "16",
                            "label": "DSL 16 (16 Mbit/s – ca. 2,0 MB/s)"
                      },
                      {
                            "value": "50",
                            "label": "VDSL 50 (50 Mbit/s – ca. 6,25 MB/s)"
                      },
                      {
                            "value": "100",
                            "label": "VDSL / Kabel 100 (100 Mbit/s – ca. 12,5 MB/s)"
                      },
                      {
                            "value": "250",
                            "label": "Supervectoring 250 (250 Mbit/s – ca. 31,25 MB/s)"
                      },
                      {
                            "value": "1000",
                            "label": "Gigabit Glasfaser 1.000 (1.000 Mbit/s – ca. 125 MB/s)"
                      }
                ]
          },
          {
                "id": "overheadLoss",
                "label": "Protokoll-Overhead & Netzwerkauslastung",
                "type": "number",
                "defaultValue": 10,
                "min": 0,
                "max": 30,
                "step": 1,
                "unit": "%"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const sizeGb = Number(inputs.fileSizeGb) || 0;
      const speedMbits = Number(inputs.bandwidthMbits) || 100;
      const overhead = 1 + ((Number(inputs.overheadLoss) || 0) / 100);
      
      // 1 Byte = 8 Bits -> Effektive MB/s = Speed in Mbit/s / 8
      const theoreticalMbs = speedMbits / 8;
      const effectiveMbs = theoreticalMbs / overhead;
      
      const totalMegabytes = sizeGb * 1000;
      const durationSeconds = totalMegabytes / effectiveMbs;
      
      const minutes = Math.floor(durationSeconds / 60);
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      const remainingSecs = Math.round(durationSeconds % 60);
      
      let durationText = remainingSecs + ' Sekunden';
      if (hours > 0) {
        durationText = hours + ' Std. ' + remainingMinutes + ' Min.';
      } else if (minutes > 0) {
        durationText = minutes + ' Min. ' + remainingSecs + ' Sek.';
      }
      
      return {
        primary: { id: 'duration', label: 'Voraussichtliche Download-Dauer', value: durationSeconds, formattedValue: durationText, highlight: true },
        secondary: [
          { id: 'effectiveSpeed', label: 'Effektive Download-Geschwindigkeit', value: effectiveMbs, formattedValue: formatMeasure(effectiveMbs, 2) + ' MB/s' },
          { id: 'theoreticalSpeed', label: 'Theoretisches Maximum', value: theoreticalMbs, formattedValue: formatMeasure(theoreticalMbs, 2) + ' MB/s' },
          { id: 'fileSize', label: 'Dateigröße in Megabyte', value: totalMegabytes, formattedValue: formatMeasure(totalMegabytes, 0) + ' MB' },
        ],
        summaryText: 'Ein Download von ' + sizeGb + ' GB bei ' + speedMbits + ' Mbit/s Leitung (effektiv ca. ' + formatMeasure(effectiveMbs, 1) + ' MB/s) dauert rund ' + durationText + '.',
      };
    },
    formula: "Downloadzeit (s) = Dateigröße in MB / (Bandbreite in Mbit/s / 8) × (1 + Overhead in % / 100)",
    formulaExplanation: "Internet-Provider werben mit Megabit (Mbit/s). Downloads zeigen Browser und Launcher jedoch in Megabyte (MB/s) an. Da 1 Byte aus 8 Bits besteht, muss die Provider-Zahl immer durch 8 geteilt werden.",
    workedExample: {
          "title": "Beispiel: 50 GB Spiel mit 100 Mbit/s Leitung herunterladen",
          "inputValues": [
                {
                      "label": "Größe",
                      "value": "50 GB (50.000 MB)"
                },
                {
                      "label": "Speed",
                      "value": "100 Mbit/s"
                }
          ],
          "steps": [
                "MB/s = 100 / 8 = 12,5 MB/s (mit 10 % Overhead-Zuschlag: 12,5 / 1,1 = 11,36 MB/s)",
                "Zeit = 50.000 / 11,36 = 4.401 Sekunden ≈ 73 Minuten"
          ],
          "result": "ca. 1 Stunde und 13 Minuten"
    },
    content: {
      intro: 'Dieser Bandbreitenrechner konvertiert Internet-Übertragungsgeschwindigkeiten zwischen Mbit/s (Megabit pro Sekunde) und realer Downloadgeschwindigkeit in MB/s (Megabyte pro Sekunde).',
      details: 'Da 1 Byte aus 8 Bit besteht, muss die nominelle Leitungsbandbreite durch 8 geteilt werden: Ein Internetanschluss mit 250 Mbit/s lädt Daten maximal mit theoretisch 31,25 Megabyte pro Sekunde (MB/s) herunter.',
    },
    faqs: [
      { question: 'Wie lange dauert der Download eines 50-GB-Spiels bei einer 100-Mbit/s-Leitung?', answer: '100 Mbit/s entsprechen theoretisch 12,5 MB/s; damit wären 50.000 MB nach 4.000 Sekunden (rund 67 Minuten) geladen. Der Rechner schlägt standardmäßig 10 % Overhead auf die Downloadzeit auf (effektiv 12,5 / 1,1 = 11,36 MB/s). So ergeben sich rund 4.400 Sekunden, also etwa 1 Stunde und 13 Minuten.' },
      { question: 'Warum erreichen Speedtests selten die gebuchte maximale Bandbreite?', answer: 'Durch Netzwerk-Overhead (TCP/IP-Header verbrauchen ca. 5–10 % der Bandbreite), WLAN-Störungen oder Auslastung der Server des Anbieters.' },
    ],
    relatedSlugs: ['daten-speicher-umrechner', 'zeit-umrechner', 'stromkostenrechner'],
  },
  {
    id: "drehmoment-umrechner",
    slug: "drehmoment-umrechner",
    name: "Drehmoment Umrechner (Nm in ft-lb, in-lb & kpm)",
    shortName: "Drehmoment Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Drehmoment Umrechner – Newtonmeter in ft-lb & kpm',
    metaDescription: 'Rechnen Sie Drehmomente für Drehmomentschlüssel und Kfz um: Newtonmeter (Nm), Foot-Pounds (ft-lb / lbf-ft), Inch-Pounds (in-lb) und Kilopondmeter (kpm).',
    h1: 'Drehmoment Umrechner – Nm, ft-lb & in-lb präzise umrechnen',
    shortDescription: 'Konvertiert Newtonmeter in Foot-Pounds für Werkzeug und Kraftfahrzeuge.',
    searchKeywords: ["drehmoment umrechner nm in ft lb","newtonmeter in foot pounds umrechnen","drehmomentschluessel tabelle nm in lb","drehmoment kpm newtonmeter"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"nm": "Nm", "ftlb": "ft-lb", "inlb": "in-lb", "kpm": "kpm"} },
                "label": "Drehmomentwert",
                "type": "number",
                "defaultValue": 120,
                "min": 0.01,
                "max": 100000,
                "step": 1,
                "unit": "Drehmoment"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "nm",
                "options": [
                      {
                            "value": "nm",
                            "label": "Newtonmeter (Nm = N·m)"
                      },
                      {
                            "value": "ftlb",
                            "label": "Foot-Pounds (ft-lb / lbf·ft)"
                      },
                      {
                            "value": "inlb",
                            "label": "Inch-Pounds (in-lb)"
                      },
                      {
                            "value": "kpm",
                            "label": "Kilopondmeter (kpm)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Newtonmeter (Nm):
      let nm = val;
      if (unit === 'ftlb') nm = val * 1.3558179483314;
      else if (unit === 'inlb') nm = val * 0.1129848290276;
      else if (unit === 'kpm') nm = val * 9.80665;
      
      const ftlb = nm / 1.3558179483314;
      const inlb = nm / 0.1129848290276;
      const kpm = nm / 9.80665;
      
      return {
        primary: { id: 'nm', label: 'Drehmoment in Newtonmetern (Nm)', value: nm, formattedValue: formatMeasure(nm, 2) + ' Nm', highlight: true },
        secondary: [
          { id: 'ftlb', label: 'Foot-Pounds (ft-lb)', value: ftlb, formattedValue: formatMeasure(ftlb, 2) + ' ft-lb' },
          { id: 'inlb', label: 'Inch-Pounds (in-lb)', value: inlb, formattedValue: formatMeasure(inlb, 1) + ' in-lb' },
          { id: 'kpm', label: 'Kilopondmeter (kpm)', value: kpm, formattedValue: formatMeasure(kpm, 2) + ' kpm' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(nm, 2) + ' Nm bzw. ' + formatMeasure(ftlb, 2) + ' ft-lb.',
      };
    },
    formula: "1 Nm ≈ 0,737562 ft-lb; 1 ft-lb ≈ 1,35582 Nm; 1 kpm ≈ 9,80665 Nm",
    formulaExplanation: "Drehmoment ist das Produkt aus Hebelarm r und senkrecht angreifender Kraft F (M = F · r). 1 Newtonmeter ist die Hebelwirkung von 1 Newton Kraft an einem Hebel von 1 Meter.",
    workedExample: {
          "title": "Beispiel: Radmuttern anziehen mit 120 Nm in ft-lb",
          "inputValues": [
                {
                      "label": "Drehmoment",
                      "value": "120 Nm"
                }
          ],
          "steps": [
                "ft-lb = 120 / 1,35582 = 88,51 ft-lb"
          ],
          "result": "88,5 ft-lb"
    },
    content: {
      intro: 'Dieser Drehmomentkonverter rechnet Drehmomente zwischen Newtonmetern (Nm), Kilopondmetern (kpm) sowie imperialen Foot-Pounds (ft-lb) und Inch-Pounds (in-lb) um.',
      details: '1 Newtonmeter (Nm) ist das Drehmoment, das eine Kraft von 1 Newton bei einem Hebelarm von 1 Meter erzeugt. 1 Foot-Pound (ft-lb) entspricht ca. 1,3558 Nm; 1 Nm entspricht ca. 0,7376 ft-lb.',
    },
    faqs: [
      { question: 'Mit wie viel Drehmoment zieht man Alufelgen beim Auto an?', answer: 'Das richtige Anzugsdrehmoment steht in der Betriebsanleitung des Fahrzeugs oder im Felgengutachten und unterscheidet sich je nach Modell und Radschraube. Ziehen Sie die Radschrauben über Kreuz mit dem Drehmomentschlüssel an und prüfen Sie sie nach den ersten rund 50 km noch einmal. Mit diesem Rechner übertragen Sie den Wert, falls Ihr Schlüssel in ft-lb skaliert ist.' },
      { question: 'Wie hängt das Drehmoment mit der Motorleistung zusammen?', answer: 'Leistung in kW = (Drehmoment in Nm · Drehzahl in U/min) / 9549. Bei gleicher Drehzahl erzeugt mehr Drehmoment direkt mehr mechanische Leistung.' },
    ],
    relatedSlugs: ['drehzahl-umfangsgeschwindigkeit-rechner', 'leistung-umrechner', 'kraft-umrechner', 'reifen-abrollumfang-rechner'],
  },
  {
    id: "kraft-umrechner",
    slug: "kraft-umrechner",
    name: "Kraft Umrechner (Newton N, Kilonewton kN, Kilopond kp & lbf)",
    shortName: "Kraft Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Kraft Umrechner – Newton, Kilonewton, Kilopond',
    metaDescription: 'Rechnen Sie physikalische Kräfte und Zugkräfte um: Newton (N), Kilonewton (kN), Meganewton (MN), Kilopond (kp) und Pound-force (lbf) – mit der entsprechenden Masse in Tonnen.',
    h1: 'Kraft Umrechner – Newton, kN, Kilopond & Pound-force',
    shortDescription: 'Konvertiert physikalische Kräfte zwischen Newton, kN und lbf.',
    searchKeywords: ["kraft umrechner newton kilonewton kn","kilonewton in tonnen umrechnen fahrstuhllast","kilopond kp in newton n","pound force lbf in newton rechner"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"kn": "kN", "n": "N", "mn": "MN", "kp": "kp", "lbf": "lbf"} },
                "label": "Kraftwert",
                "type": "number",
                "defaultValue": 10,
                "min": 0.0001,
                "max": 1000000000,
                "step": 0.5,
                "unit": "Kraft"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "kn",
                "options": [
                      {
                            "value": "kn",
                            "label": "Kilonewton (kN = 1.000 N)"
                      },
                      {
                            "value": "n",
                            "label": "Newton (N = kg·m/s²)"
                      },
                      {
                            "value": "mn",
                            "label": "Meganewton (MN = 10⁶ N)"
                      },
                      {
                            "value": "kp",
                            "label": "Kilopond (kp = 9,80665 N)"
                      },
                      {
                            "value": "lbf",
                            "label": "Pound-force (lbf ≈ 4,4482 N)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Newton (N):
      let n = val * 1000;
      if (unit === 'n') n = val;
      else if (unit === 'mn') n = val * 1000000;
      else if (unit === 'kp') n = val * 9.80665;
      else if (unit === 'lbf') n = val * 4.4482216152605;
      
      const kn = n / 1000;
      const kp = n / 9.80665;
      const lbf = n / 4.4482216152605;
      const tonnesWeight = n / 9806.65; // Entsprechende Erd-Gewichtsmasse
      
      return {
        primary: { id: 'kn', label: 'Kraft in Kilonewton (kN)', value: kn, formattedValue: formatMeasure(kn, 3) + ' kN', highlight: true },
        secondary: [
          { id: 'n', label: 'Newton (N)', value: n, formattedValue: formatMeasure(n, 1) + ' N' },
          { id: 'tonnes', label: 'Entsprechende Masse auf der Erde (g = 9,81 m/s²)', value: tonnesWeight, formattedValue: 'ca. ' + formatMeasure(tonnesWeight, 3) + ' Tonnen' },
          { id: 'lbf', label: 'Pound-force (lbf)', value: lbf, formattedValue: formatMeasure(lbf, 2) + ' lbf' },
          { id: 'kp', label: 'Kilopond (kp)', value: kp, formattedValue: formatMeasure(kp, 2) + ' kp' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(kn, 2) + ' kN (' + formatMeasure(n, 0) + ' N). Dies entspricht der Gewichtskraft von ca. ' + formatMeasure(tonnesWeight, 2) + ' Tonnen.',
      };
    },
    formula: "1 N = 1 kg × m/s²; 1 kN = 1.000 N; 1 kp = 9,80665 N; 1 lbf ≈ 4,44822 N",
    formulaExplanation: "1 Newton ist die Kraft, die einem ruhenden Körper der Masse 1 Kilogramm eine Beschleunigung von 1 m/s² erteilt. Auf der Erde entspricht eine Masse von 100 Gramm ungefähr 1 Newton Gewichtskraft.",
    workedExample: {
          "title": "Beispiel: 10 kN Zugkraft einer Seilwinde in Tonnen",
          "inputValues": [
                {
                      "label": "Kraft",
                      "value": "10 kN"
                }
          ],
          "steps": [
                "Masse = 10.000 N / 9,81 m/s² = 1.019,4 kg ≈ 1,02 Tonnen"
          ],
          "result": "Gewichtskraft von ca. 1,02 Tonnen"
    },
    content: {
      intro: 'Dieser physikalische Kraftrechner transformiert Einheiten zwischen Newton (N), Kilonewton (kN), Meganewton (MN) und veralteten oder angloamerikanischen Einheiten wie Kilopond (kp) und Pound-force (lbf).',
      details: 'Nach dem 2. Newtonschen Axiom (F = m · a) beschleunigt 1 Newton eine Masse von 1 kg um 1 m/s². 1 Kilopond (kp) entspricht der Gewichtskraft von 1 kg auf der Erde: 1 kp = 9,80665 N.',
    },
    faqs: [
      { question: 'Wie viel Newton Gewichtskraft übt eine Tafel Schokolade (100 g) aus?', answer: 'Auf der Erdoberfläche üben 100 Gramm Masse durch die Erdbeschleunigung (g ≈ 9,81 m/s²) eine Schwerkraft von ziemlich genau 1 Newton (ca. 0,981 N) aus.' },
      { question: 'Was hält ein Kletterkarabiner mit der Angabe 24 kN aus?', answer: '24 Kilonewton entsprechen einer Bruchlast von ca. 2.447 kg Gewichtskraft (statisch fast 2,5 Tonnen).' },
    ],
    relatedSlugs: ['druck-umrechner', 'drehmoment-umrechner', 'baugrund-tragfaehigkeit-rechner'],
  },
  {
    id: "kraftstoffverbrauch-umrechner",
    slug: "kraftstoffverbrauch-umrechner",
    name: "Spritverbrauch Umrechner (l/100km in MPG US & UK)",
    shortName: "Verbrauch Umrechner",
    category: "einheiten",
    subcategory: "Fahrzeuge & Mobilität",
    metaTitle: 'Spritverbrauch Umrechner – l/100km in MPG umrechnen',
    metaDescription: 'Rechnen Sie den Kraftstoffverbrauch um zwischen Litern pro 100 Kilometer (l/100km), US Miles per Gallon (MPG), UK Imperial MPG und km pro Liter.',
    h1: 'Spritverbrauch Umrechner – l/100km in MPG umrechnen',
    shortDescription: 'Konvertiert l/100km in US- und UK-Miles-per-Gallon (MPG).',
    searchKeywords: ["spritverbrauch umrechner l 100km in mpg","miles per gallon in liter pro 100 km","us mpg in liter umrechnen","kraftstoffverbrauch rechner umrechnung"],
    inputs: [
          {
                "id": "inputValue",
                "label": "Verbrauchswert",
                "type": "number",
                "defaultValue": 6.5,
                "min": 0.1,
                "max": 100,
                "step": 0.1,
                "unit": "Verbrauch"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "l100km",
                "options": [
                      {
                            "value": "l100km",
                            "label": "Liter pro 100 km (l/100km – Europa)"
                      },
                      {
                            "value": "usmpg",
                            "label": "US Miles per Gallon (MPG US)"
                      },
                      {
                            "value": "ukmpg",
                            "label": "UK Miles per Gallon (MPG UK Imperial)"
                      },
                      {
                            "value": "kml",
                            "label": "Kilometer pro Liter (km/l)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const rawVal = inputs.inputValue !== undefined && inputs.inputValue !== '' ? Number(inputs.inputValue) : 6.5;
      const unit = inputs.inputUnit || 'l100km';

      if (isNaN(rawVal) || rawVal <= 0) {
        return {
          primary: { id: 'l100km', label: 'Verbrauch in Liter pro 100 km', value: 0, formattedValue: '0,00 l/100km' },
          secondary: [
            { id: 'usmpg', label: 'US Miles per Gallon (MPG)', value: 0, formattedValue: '0,0 MPG (US)' },
            { id: 'ukmpg', label: 'UK Miles per Gallon (MPG)', value: 0, formattedValue: '0,0 MPG (UK)' },
            { id: 'kml', label: 'Reichweite pro Liter', value: 0, formattedValue: '0,00 km/l' },
          ],
          error: 'Bitte geben Sie einen positiven Verbrauchswert größer als 0 ein.',
        };
      }

      const val = rawVal;
      // Basis l/100km:
      let l100km = val;
      if (unit === 'usmpg') l100km = 235.214583 / val;
      else if (unit === 'ukmpg') l100km = 282.4809363 / val;
      else if (unit === 'kml') l100km = 100 / val;

      const usmpg = l100km > 0 ? 235.214583 / l100km : 0;
      const ukmpg = l100km > 0 ? 282.4809363 / l100km : 0;
      const kml = l100km > 0 ? 100 / l100km : 0;

      return {
        primary: { id: 'l100km', label: 'Verbrauch in Liter pro 100 km', value: l100km, formattedValue: formatMeasure(l100km, 2) + ' l/100km', highlight: true },
        secondary: [
          { id: 'usmpg', label: 'US Miles per Gallon (MPG)', value: usmpg, formattedValue: formatMeasure(usmpg, 1) + ' MPG (US)' },
          { id: 'ukmpg', label: 'UK Miles per Gallon (MPG)', value: ukmpg, formattedValue: formatMeasure(ukmpg, 1) + ' MPG (UK)' },
          { id: 'kml', label: 'Reichweite pro Liter', value: kml, formattedValue: formatMeasure(kml, 2) + ' km/l' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(l100km, 2) + ' l/100km (' + formatMeasure(usmpg, 1) + ' US MPG bzw. ' + formatMeasure(kml, 2) + ' km pro Liter).',
      };
    },
    formula: "US MPG = 235,215 / (l/100km); l/100km = 235,215 / US MPG; km/l = 100 / (l/100km)",
    formulaExplanation: "Während in Kontinentaleuropa der Verbrauch pro feste Distanz (Liter auf 100 km) gemessen wird, misst man im angloamerikanischen Raum die erreichte Distanz pro Volumeneinheit (Meilen pro Gallone).",
    workedExample: {
          "title": "Beispiel: Ein US-Auto mit 30 MPG in l/100km umrechnen",
          "inputValues": [
                {
                      "label": "Verbrauch",
                      "value": "30 US MPG"
                }
          ],
          "steps": [
                "l/100km = 235,215 / 30 = 7,84 l/100km"
          ],
          "result": "7,84 l/100km"
    },
    content: {
      intro: 'Dieser Verbrauchsrechner transformiert den europäischen Kraftstoffverbrauch in l/100 km in die angloamerikanischen Einheiten MPG (US Miles per Gallon) und UK MPG.',
      details: 'Aufgrund der inversen Relation (l/100 km misst verbrauchten Sprit pro Distanz; MPG misst Reichweite pro Spritmenge) gilt die reziproke Formel: MPG (US) = 235,215 / (l/100 km). Ein Verbrauch von 5 l/100 km entspricht ca. 47,04 US-MPG.',
    },
    faqs: [
      { question: 'Warum sinkt der MPG-Wert, wenn das Auto mehr Sprit verbraucht?', answer: 'Weil MPG angibt, wie viele Meilen man mit einer einzigen Gallone weit fahren kann: Ein sparsameres Fahrzeug fährt weiter und hat daher einen höheren MPG-Wert.' },
      { question: 'Was entspricht ein Verbrauch von 8 Litern auf 100 km in US-MPG?', answer: '235,215 / 8 = 29,40 US-MPG.' },
    ],
    relatedSlugs: ['spritkostenrechner', 'geschwindigkeit-umrechner', 'volumen-umrechner', 'fahrtkostenrechner', 'pendlerpauschale-rechner', 'kraftstoffverbrauch-rechner'],
  },
  {
    id: "roemische-zahlen-umrechner",
    slug: "roemische-zahlen-umrechner",
    name: "Römische Zahlen Umrechner (Dezimal in Römisch & Römisch in Dezimal)",
    shortName: "Römische Zahlen",
    category: "einheiten",
    subcategory: "Zahlensysteme",
    metaTitle: 'Römische Zahlen Umrechner – Arabische in Römische Zahlen',
    metaDescription: 'Konvertieren Sie arabische Dezimalzahlen (1 bis 3999) in römische Ziffern (I, V, X, L, C, D, M) mit Subtraktionsregel und detaillierter Zusammensetzung.',
    h1: 'Römische Zahlen Umrechner – Arabisch in Römisch sofort umrechnen',
    shortDescription: 'Wandelt Dezimalzahlen in römische Ziffern um.',
    searchKeywords: ["roemische zahlen umrechner dezimal","arabische zahlen in roemische ziffern umwandeln","roemische zahlen tabelle m d c l x v i","jahr 2026 roemische zahlen mmxxvi"],
    inputs: [
          {
                "id": "decimalNumber",
                "label": "Dezimalzahl (1 bis 3.999)",
                "type": "number",
                "defaultValue": 2026,
                "min": 1,
                "max": 3999,
                "step": 1,
                "unit": ""
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const num = Math.min(3999, Math.max(1, Math.round(Number(inputs.decimalNumber) || 1)));
      
      const lookup = [
        { val: 1000, rom: 'M' },
        { val: 900, rom: 'CM' },
        { val: 500, rom: 'D' },
        { val: 400, rom: 'CD' },
        { val: 100, rom: 'C' },
        { val: 90, rom: 'XC' },
        { val: 50, rom: 'L' },
        { val: 40, rom: 'XL' },
        { val: 10, rom: 'X' },
        { val: 9, rom: 'IX' },
        { val: 5, rom: 'V' },
        { val: 4, rom: 'IV' },
        { val: 1, rom: 'I' },
      ];
      
      let roman = '';
      let n = num;
      const breakdown = [];
      
      for (const item of lookup) {
        while (n >= item.val) {
          roman += item.rom;
          breakdown.push(item.rom + ' (' + item.val + ')');
          n -= item.val;
        }
      }
      
      return {
        primary: { id: 'roman', label: 'Römische Ziffern', value: num, formattedValue: roman, highlight: true },
        secondary: [
          { id: 'breakdown', label: 'Zusammensetzung', value: 0, formattedValue: breakdown.join(' + ') },
          { id: 'digitsCount', label: 'Anzahl Schriftzeichen', value: roman.length, formattedValue: roman.length + ' Zeichen' },
        ],
        summaryText: 'Die arabische Zahl ' + num + ' lautet in römischen Ziffern: ' + roman + '.',
      };
    },
    formula: "M = 1000, D = 500, C = 100, L = 50, X = 10, V = 5, I = 1 (mit Subtraktionsregel IV=4, IX=9, XL=40, XC=90, CD=400, CM=900)",
    formulaExplanation: "Römische Zahlen sind ein additives Zahlsystem mit Subtraktionsregel: Steht ein kleineres Zeichen vor einem größeren (z. B. IX), wird es abgezogen (10 - 1 = 9).",
    workedExample: {
          "title": "Beispiel: Das Jahr 2026 in römischen Ziffern",
          "inputValues": [
                {
                      "label": "Zahl",
                      "value": "2026"
                }
          ],
          "steps": [
                "2000 = MM",
                "20 = XX",
                "6 = VI",
                "Zusammen = MMXXVI"
          ],
          "result": "MMXXVI"
    },
    content: {
      intro: 'Dieser Zahlenwandler übersetzt arabische Dezimalzahlen (1 bis 3999) in korrekte römische Ziffern (I, V, X, L, C, D, M) und decodiert historische Inschriften.',
      details: 'Die Werte der Grundzeichen lauten: I=1, V=5, X=10, L=50, C=100, D=500, M=1.000. Nach der Subtraktionsregel darf ein kleineres Zeichen vor einem größeren stehen, um 4 (IV), 9 (IX), 40 (XL), 90 (XC), 400 (CD) oder 900 (CM) darzustellen.',
    },
    faqs: [
      { question: 'Wie schreibt man das Jahr 2026 in römischen Zahlen?', answer: 'MMXXVI (M=1000 + M=1000 + X=10 + X=10 + V=5 + I=1 = 2026).' },
      { question: 'Gibt es im römischen Zahlensystem eine Ziffer für die Null?', answer: 'Nein, die antiken Römer kannten kein Zeichen für die Null; das Konzept der Null als Ziffer wurde erst im Mittelalter über das indisch-arabische Zahlensystem in Europa eingeführt.' },
    ],
    relatedSlugs: ['binaer-hex-dezimal-umrechner', 'zeit-umrechner', 'daten-speicher-umrechner', 'hexadezimal-rechner'],
  },
  {
    id: "binaer-hex-dezimal-umrechner",
    slug: "binaer-hex-dezimal-umrechner",
    name: "Zahlensysteme-Umrechner: Binär, Oktal, Dezimal & Hexadezimal (mit Hex-Rechner)",
    shortName: "Binär & Hex Umrechner",
    category: "einheiten",
    subcategory: "Zahlensysteme",
    metaTitle: 'Binär Hex Dezimal Umrechner – mit Hex-Rechner & Farbcodes',
    metaDescription: 'Zahlen kostenlos zwischen Binär, Oktal, Dezimal und Hexadezimal umrechnen – Eingabe in jeder Basis, mit Hex-Rechner und Farbcode in RGB.',
    h1: 'Binär, Hex und Dezimal umrechnen – Zahlensysteme, Hex-Rechner und Farbcodes',
    shortDescription: 'Rechnet Zahlen zwischen Binär (Basis 2), Oktal (8), Dezimal (10) und Hexadezimal (16) um – Sie können in jeder Basis eingeben. Dazu: Rechnen mit Hex- und Binärzahlen und Hex-Farbcodes in RGB.',
    searchKeywords: [
      "binär hex dezimal umrechner",
      "hexadezimal umrechnen",
      "hex in dezimal",
      "dezimal in hex",
      "binär in dezimal",
      "dezimal in binär",
      "dualzahl umrechnen",
      "oktal umrechnen",
      "hexadezimal rechner",
      "hex rechner addieren",
      "hex farbcode in rgb",
    ],
    inputs: [
      {
        id: "mode",
        label: "Was möchten Sie tun?",
        type: "select",
        defaultValue: "convert",
        options: [
          { value: "convert", label: "Zahl umrechnen (Binär, Oktal, Dezimal, Hex)" },
          { value: "arithmetic", label: "Rechnen mit Hex-, Binär- oder Oktalzahlen" },
          { value: "color", label: "Hex-Farbcode ↔ RGB umrechnen" },
        ],
      },
      {
        id: "inputBase",
        label: "Zahlensystem der Eingabe",
        type: "select",
        defaultValue: "10",
        options: [
          { value: "10", label: "Dezimal (Basis 10)" },
          { value: "16", label: "Hexadezimal (Basis 16)" },
          { value: "2", label: "Binär / Dual (Basis 2)" },
          { value: "8", label: "Oktal (Basis 8)" },
        ],
        dependsOn: { field: "mode", value: "convert" },
      },
      {
        id: "numberValue",
        label: "Dezimalzahl",
        type: "text",
        defaultValue: "255",
        helpText: "Ganze Zahl bis 256 Bit. Leerzeichen und ein Minuszeichen sind erlaubt.",
        dependsOn: { field: "mode", value: "convert" },
        conditionalLabels: [
          { condition: { field: "inputBase", value: "16" }, label: "Hexadezimalzahl (z. B. FF, 1A3 oder 0x7F)" },
          { condition: { field: "inputBase", value: "2" }, label: "Binärzahl (z. B. 1111 1111)" },
          { condition: { field: "inputBase", value: "8" }, label: "Oktalzahl (z. B. 755)" },
        ],
      },
      {
        id: "arithBase",
        label: "Zahlensystem der Rechnung",
        type: "select",
        defaultValue: "16",
        options: [
          { value: "16", label: "Hexadezimal (Basis 16)" },
          { value: "2", label: "Binär / Dual (Basis 2)" },
          { value: "8", label: "Oktal (Basis 8)" },
          { value: "10", label: "Dezimal (Basis 10)" },
        ],
        dependsOn: { field: "mode", value: "arithmetic" },
      },
      { id: "numberA", label: "Erste Zahl", type: "text", defaultValue: "FF", dependsOn: { field: "mode", value: "arithmetic" } },
      {
        id: "operator",
        label: "Rechenart",
        type: "select",
        defaultValue: "add",
        options: [
          { value: "add", label: "+ Addition" },
          { value: "sub", label: "− Subtraktion" },
          { value: "mul", label: "× Multiplikation" },
          { value: "div", label: "÷ Ganzzahlige Division (mit Rest)" },
          { value: "and", label: "AND (bitweises Und)" },
          { value: "or", label: "OR (bitweises Oder)" },
          { value: "xor", label: "XOR (bitweises exklusives Oder)" },
        ],
        dependsOn: { field: "mode", value: "arithmetic" },
      },
      { id: "numberB", label: "Zweite Zahl", type: "text", defaultValue: "1A", dependsOn: { field: "mode", value: "arithmetic" } },
      {
        id: "colorValue",
        label: "Farbcode (Hex oder RGB)",
        type: "text",
        defaultValue: "#FF8000",
        helpText: "Hex-Code wie #FF8000 oder #F80 – oder RGB-Werte wie 255, 128, 0.",
        dependsOn: { field: "mode", value: "color" },
      },
    ],
    calculate: calculateNumberSystems,
    formula: "Dezimalwert = Σ Ziffer × Basis^Stelle; Hex-Ziffern: 0–9, A = 10, B = 11, C = 12, D = 13, E = 14, F = 15",
    formulaExplanation: "Jede Stelle hat den Wert der Basis hoch ihrer Position, von rechts bei 0 beginnend. Für die Umrechnung ins Dezimalsystem multiplizieren Sie jede Ziffer mit ihrem Stellenwert und addieren. Umgekehrt teilen Sie die Dezimalzahl wiederholt durch die Basis und lesen die Reste von unten nach oben. Eine Hex-Stelle entspricht genau 4 Binärstellen, eine Oktalstelle genau 3.",
    workedExample: {
      title: "Beispiel: Dezimal 255 in Hex, Binär und Oktal",
      inputValues: [{ label: "Eingabe", value: "255 (dezimal)" }],
      steps: ["255 ÷ 16 = 15 Rest 15 → F F", "Binär: 1111 1111 (8 Einsen)", "Oktal: 255 = 3 × 64 + 7 × 8 + 7 → 377"],
      result: "Hex FF, Binär 1111 1111, Oktal 377",
      inputs: { mode: "convert", inputBase: "10", numberValue: "255" },
    },
    workedExamples: [
      {
        title: "Beispiel 1: Dezimal 255 in Hex, Binär und Oktal",
        inputValues: [{ label: "Eingabe", value: "255 (dezimal)" }],
        steps: ["255 ÷ 16 = 15 Rest 15 → F F", "Binär: 1111 1111 (8 Einsen)", "Oktal: 255 = 3 × 64 + 7 × 8 + 7 → 377"],
        result: "Hex FF, Binär 1111 1111, Oktal 377",
        inputs: { mode: "convert", inputBase: "10", numberValue: "255" },
      },
      {
        title: "Beispiel 2: Hexadezimal 1A3 in Dezimal",
        inputValues: [{ label: "Eingabe", value: "1A3 (hexadezimal)" }],
        steps: ["1 × 16² = 256", "A (10) × 16¹ = 160", "3 × 16⁰ = 3", "256 + 160 + 3 = 419"],
        result: "Dezimal 419, Binär 0001 1010 0011, Oktal 643",
        inputs: { mode: "convert", inputBase: "16", numberValue: "1A3" },
      },
      {
        title: "Beispiel 3: Hex-Addition FF + 1A",
        inputValues: [{ label: "Rechnung", value: "FF + 1A (hexadezimal)" }],
        steps: ["FF = 255, 1A = 26", "255 + 26 = 281", "281 = 1 × 256 + 1 × 16 + 9 → 119 (hex)"],
        result: "FF + 1A = 119 (hex) = 281 (dezimal)",
        inputs: { mode: "arithmetic", arithBase: "16", numberA: "FF", operator: "add", numberB: "1A" },
      },
      {
        title: "Beispiel 4: Farbcode #FF8000 in RGB",
        inputValues: [{ label: "Farbcode", value: "#FF8000" }],
        steps: ["Rot: FF = 15 × 16 + 15 = 255", "Grün: 80 = 8 × 16 + 0 = 128", "Blau: 00 = 0"],
        result: "rgb(255, 128, 0) – ein kräftiges Orange",
        inputs: { mode: "color", colorValue: "#FF8000" },
      },
    ],
    content: {
      intro: 'Mit diesem Rechner rechnen Sie Zahlen kostenlos zwischen Binär-, Oktal-, Dezimal- und Hexadezimalsystem um. Sie können die Zahl in jeder dieser Basen eingeben und sehen sofort alle anderen Darstellungen. Zusätzlich rechnen Sie direkt mit Hex- oder Binärzahlen (+, −, ×, ÷, AND, OR, XOR) und wandeln Hex-Farbcodes in RGB-Werte um.',
      sections: [
        {
          title: 'So funktionieren die Zahlensysteme',
          content: 'Das Dezimalsystem nutzt 10 Ziffern, das Binärsystem 2, das Oktalsystem 8 und das Hexadezimalsystem 16 (0–9 und A–F). Jede Stelle steht für eine Potenz der Basis. Eine Hex-Ziffer fasst genau 4 Bit zusammen, zwei Hex-Ziffern ergeben ein Byte (00 bis FF).\n\n| Dezimal | Binär | Oktal | Hexadezimal |\n| --- | --- | --- | --- |\n| 0 | 0 | 0 | 0 |\n| 1 | 1 | 1 | 1 |\n| 2 | 10 | 2 | 2 |\n| 7 | 111 | 7 | 7 |\n| 8 | 1000 | 10 | 8 |\n| 10 | 1010 | 12 | A |\n| 15 | 1111 | 17 | F |\n| 16 | 1 0000 | 20 | 10 |\n| 255 | 1111 1111 | 377 | FF |\n| 256 | 1 0000 0000 | 400 | 100 |',
        },
        {
          title: 'Rechnen mit Hex- und Binärzahlen',
          content: 'Wählen Sie „Rechnen mit Hex-, Binär- oder Oktalzahlen“, das Zahlensystem und die Rechenart. Der Rechner zeigt das Ergebnis im gewählten System und zusätzlich in allen anderen. Die Division ist ganzzahlig und gibt den Rest mit aus, wie in Programmiersprachen üblich.\n\nAND, OR und XOR verknüpfen die Zahlen Bit für Bit. Das brauchen Sie etwa für Bitmasken: FF AND 0F ergibt 0F, weil nur die unteren 4 Bit in beiden Zahlen gesetzt sind. Für den Rest einer Division im Dezimalsystem gibt es außerdem den [Modulo-Rechner](/rechner/modulo-rechner/).',
        },
        {
          title: 'Hex-Farbcodes in RGB umrechnen',
          content: 'Ein Web-Farbcode wie #FF8000 besteht aus drei Hex-Paaren für Rot, Grün und Blau. Jedes Paar reicht von 00 (0) bis FF (255). #FF8000 bedeutet also Rot 255, Grün 128, Blau 0 – ein kräftiges Orange. Die Kurzform #F80 verdoppelt jede Ziffer und ist identisch mit #FF8800.\n\nDer Rechner arbeitet in beide Richtungen: Geben Sie einen Hex-Code ein, erhalten Sie die RGB-Werte. Geben Sie drei RGB-Werte ein, erhalten Sie den Hex-Code. Wie viele Byte, Kilobyte oder Gigabyte eine Datenmenge hat, rechnen Sie mit dem [Daten-Speicher-Umrechner](/rechner/daten-speicher-umrechner/) um.',
        },
      ],
      details: 'Hex → Dezimal: 1A3 = 1 × 256 + 10 × 16 + 3 = 419. Dezimal → Binär: 13 ÷ 2 = 6 Rest 1, 6 ÷ 2 = 3 Rest 0, 3 ÷ 2 = 1 Rest 1, 1 ÷ 2 = 0 Rest 1 → von unten gelesen 1101.',
    },
    faqs: [
      { question: 'Wie rechnet man Hexadezimal in Dezimal um?', answer: 'Multiplizieren Sie jede Ziffer mit 16 hoch ihrer Stelle und addieren Sie. A bis F stehen für 10 bis 15. Beispiel: FF = 15 × 16 + 15 = 255.' },
      { question: 'Wie rechnet man eine Dezimalzahl in Binär um?', answer: 'Teilen Sie die Zahl wiederholt durch 2 und notieren Sie jeden Rest. Die Reste von unten nach oben gelesen ergeben die Binärzahl. Beispiel: 13 ergibt die Reste 1, 0, 1, 1 – also 1101.' },
      { question: 'Wie rechnet man die Binärzahl 10110 in eine Dezimalzahl um?', answer: 'Von rechts nach links haben die Stellen die Werte 1, 2, 4, 8 und 16. Addieren Sie die Werte der Einsen: 2 + 4 + 16 = 22.' },
      { question: 'Wie rechnet man mit Hexadezimalzahlen?', answer: 'Am einfachsten über das Dezimalsystem: Umrechnen, rechnen, zurückrechnen. FF + 1A sind 255 + 26 = 281, und 281 ist hexadezimal 119. Der Rechner übernimmt alle drei Schritte.' },
      { question: 'Wie wandelt man einen Hex-Farbcode in RGB um?', answer: 'Teilen Sie den Code in drei Paare und rechnen Sie jedes Paar in eine Dezimalzahl um. #FF8000 ergibt Rot FF = 255, Grün 80 = 128 und Blau 00 = 0, also rgb(255, 128, 0).' },
      { question: 'Wofür wird das Oktalsystem heute genutzt?', answer: 'Vor allem für Dateirechte unter Linux und Unix. Bei chmod 755 steht jede Ziffer für 3 Bit: 7 = 111 (lesen, schreiben, ausführen), 5 = 101 (lesen, ausführen).' },
    ],
    relatedSlugs: ['daten-speicher-umrechner', 'datenrate-bandbreite-umrechner', 'modulo-rechner'],
  },
  {
    id: "zoll-in-cm-rechner",
    slug: "zoll-in-cm-rechner",
    name: "Zoll-in-cm-Rechner (Inch ↔ Zentimeter & Bildschirmmaße)",
    shortName: "Zoll-in-cm-Rechner",
    category: "einheiten",
    subcategory: "Geometrische Maße",
    metaTitle: 'Zoll in cm umrechnen: 1 Zoll = 2,54 cm (mit Tabelle)',
    metaDescription: 'Zoll und Zentimeter sofort umrechnen: 1 Zoll = 2,54 cm, 12 Zoll = 30,48 cm, ein 55-Zoll-Fernseher hat 139,7 cm Diagonale. Mit Tabelle.',
    h1: 'Zoll in cm umrechnen – Inch ↔ Zentimeter Rechner',
    shortDescription: 'Konvertiert Zoll (Inch) in cm und umgekehrt, ermittelt exakte 16:9 Bildschirmabmessungen und Displayflächen.',
    searchKeywords: ["zoll in cm rechner inch umrechnen","fernseher zoll in cm bildschirmdiagonale","cm in zoll umrechner","display breite hoehe 16 zu 9 zoll","1 zoll wieviel cm 2 54"],
    inputs: [
      {
        id: "inches",
        label: "Zoll / Inch (\")",
        type: "number",
        defaultValue: 55,
        min: 0,
        step: 0.1,
        unit: "Zoll"
      },
      {
        id: "cm",
        label: "Zentimeter (cm)",
        type: "number",
        defaultValue: 139.7,
        min: 0,
        step: 0.1,
        unit: "cm"
      }
    ],
    calculate: calculateZollCmConversion,
    formula: "1 Zoll (Inch) = exakt 2,54 cm = 25,4 mm | cm = Zoll × 2,54 | Zoll = cm / 2,54",
    formulaExplanation: "Das internationale Zoll (Inch) ist seit dem internationalen Yard-and-Pound-Abkommen von 1959 exakt an das metrische System gebunden: 1 in = 2,54 cm. Für 16:9-Bildschirme errechnen sich Breite und Höhe aus der Diagonale über den Satz des Pythagoras (Breite = Diagonale × 16 / √337, Höhe = Diagonale × 9 / √337).",
    workedExample: {
      title: "Beispiel: 55-Zoll-Fernseher Bildschirmmaße",
      inputValues: [
        { label: "Diagonale", value: "55 Zoll" }
      ],
      steps: [
        "Diagonale in cm = 55 × 2,54 = 139,7 cm",
        "Breite (16:9) = 139,7 × 16 / √337 ≈ 121,76 cm",
        "Höhe (16:9) = 139,7 × 9 / √337 ≈ 68,49 cm"
      ],
      result: "139,7 cm Diagonale (ca. 122 × 68,5 cm Displayfläche)"
    },
    quickReference: [
      {
        title: "Gängige Bildschirmdiagonalen (16:9) in Zentimeter",
        content: `| Diagonale in Zoll | Diagonale in cm | Breite (16:9) ca. | Höhe (16:9) ca. | Displayfläche ca. |
|---|---|---|---|---|
| **1"** | 2,54 cm | 2,21 cm | 1,25 cm | 0,0003 m² |
| **5"** (Smartphone) | 12,70 cm | 11,07 cm | 6,23 cm | 0,0069 m² |
| **10"** (Tablet) | 25,40 cm | 22,14 cm | 12,45 cm | 0,0276 m² |
| **13,3"** (Laptop) | 33,78 cm | 29,44 cm | 16,56 cm | 0,0488 m² |
| **15,6"** (Laptop) | 39,62 cm | 34,53 cm | 19,43 cm | 0,0671 m² |
| **24"** (Monitor) | 60,96 cm | 53,13 cm | 29,89 cm | 0,1588 m² |
| **27"** (Monitor) | 68,58 cm | 59,77 cm | 33,62 cm | 0,2010 m² |
| **32"** (TV/Monitor) | 81,28 cm | 70,84 cm | 39,85 cm | 0,2823 m² |
| **40"** (TV) | 101,60 cm | 88,55 cm | 49,81 cm | 0,4411 m² |
| **43"** (TV) | 109,22 cm | 95,19 cm | 53,55 cm | 0,5097 m² |
| **50"** (TV) | 127,00 cm | 110,69 cm | 62,26 cm | 0,6892 m² |
| **55"** (TV) | 139,70 cm | 121,76 cm | 68,49 cm | 0,8339 m² |
| **65"** (TV) | 165,10 cm | 143,90 cm | 80,94 cm | 1,1647 m² |
| **75"** (TV) | 190,50 cm | 166,03 cm | 93,40 cm | 1,5507 m² |
| **85"** (TV) | 215,90 cm | 188,17 cm | 105,85 cm | 1,9918 m² |`
      }
    ],
    content: {
      intro: 'Dieser Präzisionsrechner wandelt Zollmaße (Inch) in Zentimeter sowie Zentimeter in Zoll um. Neben der reinen Längenumrechnung ermittelt er für Monitore, Fernseher und Smartphones die sichtbaren 16:9-Bildschirmabmessungen und Flächenmaße.',
      details: 'Die Definition nach internationalem Standard (NIST) lautet: 1 Zoll = exakt 2,54 Zentimeter (bzw. 25,4 Millimeter). 1 Zentimeter entspricht circa 0,393701 Zoll. Für Bildschirmgeräte im Seitenverhältnis 16:9 berechnet sich die Breite mit dem Faktor 16/√337 (≈ 0,871575) und die Höhe mit 9/√337 (≈ 0,490261) der Bildschirmdiagonale.',
    },
    faqs: [
      { question: 'Wie rechnet man Zoll in cm um?', answer: 'Multiplizieren Sie den Zollwert mit 2,54. Beispiel: 55 Zoll × 2,54 = 139,7 cm.' },
      { question: 'Wie rechnet man cm in Zoll um?', answer: 'Teilen Sie den Zentimeterwert durch 2,54 (oder multiplizieren Sie mit ca. 0,393701). Beispiel: 100 cm / 2,54 = ca. 39,37 Zoll.' },
      { question: 'Welche Maße hat ein 55-Zoll-Fernseher in cm?', answer: 'Ein 55-Zoll-Fernseher hat eine Diagonale von 139,7 cm. Bei einem Standard-Seitenverhältnis von 16:9 ist das reine Display ohne Gehäuserahmen etwa 121,8 cm breit und 68,5 cm hoch.' },
      { question: 'Was ist der Unterschied zwischen Zoll und Inch?', answer: 'Es gibt keinen Unterschied: „Inch“ ist die englische Bezeichnung und „Zoll“ das deutsche Wort für dieselbe Maßeinheit von exakt 2,54 cm (Einheitenzeichen in bzw. Anführungszeichen ").' },
    ],
    relatedSlugs: ['laengen-umrechner', 'meilen-km-umrechner', 'papierformat-din-rechner', 'rechteckrechner', 'flaeche-umrechner'],
  },
  {
    id: "zeit-umrechner",
    slug: "zeit-umrechner",
    name: "Zeit Umrechner (Sekunden, Minuten, Stunden, Tage & Jahre)",
    shortName: "Zeit Umrechner",
    category: "einheiten",
    subcategory: "Alltag & Kalender",
    metaTitle: 'Zeit umrechnen: Sekunden in Minuten, Stunden & Tage',
    metaDescription: 'Sekunden, Minuten, Stunden, Tage, Wochen und Jahre umrechnen. Beispiel: 43.000 Sekunden sind 11 Std. 56 Min. 40 Sek.; ein Tag hat 86.400 Sekunden.',
    h1: 'Zeit-Umrechner: Sekunden, Minuten, Stunden, Tage & Jahre',
    shortDescription: 'Konvertiert Zeiteinheiten exakt zwischen Sekunden, Minuten, Stunden, Tagen, Wochen und Umrechnungsjahren inklusive zusammengesetzter Zeitdarstellung.',
    searchKeywords: ["zeit umrechner sekunden minuten stunden tage","stunden in sekunden umrechnen 3600","dezimalstunden in stunden und minuten","tage in stunden umrechnen rechner","zeit umrechnen jahre sekunden"],
    inputs: [
      {
        id: "value", unitFromField: { field: 'fromUnit', units: {"seconds": "s", "minutes": "min", "hours": "h", "days": "Tage", "weeks": "Wochen", "years": "Jahre"} },
        label: "Eingabewert",
        type: "number",
        defaultValue: 90,
        min: 0,
        step: 0.5,
      },
      {
        id: "fromUnit",
        label: "Von",
        type: "select",
        defaultValue: "minutes",
        options: [
          { value: "seconds", label: "Sekunden (s)" },
          { value: "minutes", label: "Minuten (min)" },
          { value: "hours", label: "Stunden (h)" },
          { value: "days", label: "Tage (d)" },
          { value: "weeks", label: "Wochen (w)" },
          { value: "years", label: "Jahre (365,25 d)" },
        ],
      },
      {
        id: "toUnit",
        label: "Nach",
        type: "select",
        defaultValue: "hours",
        options: [
          { value: "seconds", label: "Sekunden (s)" },
          { value: "minutes", label: "Minuten (min)" },
          { value: "hours", label: "Stunden (h)" },
          { value: "days", label: "Tage (d)" },
          { value: "weeks", label: "Wochen (w)" },
          { value: "years", label: "Jahre (365,25 d)" },
        ],
      },
    ],
    calculate: calculateTimeConversion,
    formula: "Zielwert = Wert × (Basis_Quelle in s / Basis_Ziel in s)",
    formulaExplanation: "Die Sekunde (s) ist die fundamentale SI-Basiseinheit der Zeit: 1 min = 60 s | 1 h = 3.600 s | 1 d = 24 h = 86.400 s | 1 Woche = 7 d = 604.800 s | 1 Umrechnungsjahr = 365,25 d = 31.557.600 s (Julianische wissenschaftliche Standard-Konvention).",
    workedExample: {
      title: "Beispiel: 90 Minuten in Stunden umrechnen",
      inputValues: [
        { label: "Zeitwert", value: "90 Minuten" }
      ],
      steps: [
        "Stunden = 90 min ÷ 60 = 1,5 h",
        "Zusammengesetzt: 1 Stunde und 30 Minuten",
        "In Sekunden: 90 × 60 = 5.400 s"
      ],
      result: "1,50 Stunden (1 h 30 min)"
    },
    quickReference: [
      {
        title: "Grundlegende Zeitumrechnungen im Überblick",
        content: `| Zeiteinheit | Sekunden (s) | Minuten (min) | Stunden (h) | Tage (d) |
|---|---|---|---|---|
| **1 Minute** | 60 s | 1 min | ≈ 0,016667 h | ≈ 0,000694 d |
| **1 Stunde** | 3.600 s | 60 min | 1 h | ≈ 0,041667 d |
| **1 Tag** | 86.400 s | 1.440 min | 24 h | 1 d |
| **1 Woche** | 604.800 s | 10.080 min | 168 h | 7 d |
| **1 Jahr (365,25 d)** | 31.557.600 s | 525.960 min | 8.766 h | 365,25 d |`
      }
    ],
    content: {
      intro: 'Dieser Zeiteinheiten-Rechner rechnet Zeitspannen deterministisch zwischen Sekunden, Minuten, Stunden, Tagen, Wochen und wissenschaftlichen Umrechnungsjahren um.',
      details: 'Als SI-Basiseinheit dient die Sekunde (s). Gesetzlich und kalendarisch hat eine Minute exakt 60 Sekunden, eine Stunde 3.600 Sekunden und ein Tag 24 Stunden bzw. 86.400 Sekunden. In Umrechnungskonventionen (z. B. nach IAU/Julianischem Standard) wird 1 Jahr mit 365,25 Tagen (genau 31.557.600 Sekunden) angesetzt, um Schalttage statistisch abzubilden.',
    },
    faqs: [
      { question: 'Wie viele Sekunden hat eine Stunde bzw. ein Tag?', answer: 'Eine Stunde hat exakt 3.600 Sekunden (60 Minuten × 60 Sekunden). Ein voller Tag hat 24 Stunden, also 1.440 Minuten bzw. 86.400 Sekunden.' },
      { question: 'Wie rechnet man Dezimalstunden in Stunden und Minuten um?', answer: 'Multiplizieren Sie die Nachkommastellen mit 60. Beispiel: 1,5 Stunden = 1 Stunde + (0,5 × 60) Minuten = 1 Stunde und 30 Minuten. Bei 7,75 h sind es 7 Stunden und 45 Minuten.' },
      { question: 'Wie viele Tage und Sekunden hat ein Jahr in der Umrechnung?', answer: 'In der wissenschaftlichen Umrechnungskonvention wird 1 Jahr als Julianisches Jahr mit 365,25 Tagen definiert. Das entspricht exakt 8.766 Stunden, 525.960 Minuten bzw. 31.557.600 Sekunden.' },
      { question: 'Wie viele Stunden hat eine Woche?', answer: 'Eine Kalenderwoche umfasst genau 7 Tage à 24 Stunden, also 168 Stunden (entsprechend 10.080 Minuten oder 604.800 Sekunden).' },
    ],
    relatedSlugs: ['arbeitszeitrechner', 'zeitdifferenz-rechner', 'stundenrechner', 'countdown-rechner', 'laengen-umrechner'],
  },
  {
    id: "dichte-umrechner",
    slug: "dichte-umrechner",
    name: "Dichte Umrechner (g/cm³, kg/m³, kg/l & lb/cu ft)",
    shortName: "Dichte Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Dichte Umrechner – g/cm³ in kg/m³, kg/l & lb/cu ft umrechnen',
    metaDescription: 'Rechnen Sie physikalische Dichten um zwischen Gramm pro Kubikzentimeter (g/cm³), Kilogramm pro Kubikmeter (kg/m³), kg pro Liter und Pounds per cubic foot.',
    h1: 'Dichte Umrechner – g/cm³, kg/m³ & kg/l präzise umrechnen',
    shortDescription: 'Konvertiert Dichteeinheiten zwischen metrischen und angloamerikanischen Werten.',
    searchKeywords: ["dichte umrechner g cm3 in kg m3","spezifisches gewicht dichte wasser 1 g cm3","dichte umrechnen kg pro liter","density converter lb cu ft"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"gcm3": "g/cm³", "kgm3": "kg/m³", "lbcuft": "lb/ft³", "lbcuin": "lb/in³"} },
                "label": "Dichtewert",
                "type": "number",
                "defaultValue": 1,
                "min": 0.0001,
                "max": 100000,
                "step": 0.01,
                "unit": "Dichte"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit",
                "type": "select",
                "defaultValue": "gcm3",
                "options": [
                      {
                            "value": "gcm3",
                            "label": "Gramm pro Kubikzentimeter (g/cm³ = kg/l)"
                      },
                      {
                            "value": "kgm3",
                            "label": "Kilogramm pro Kubikmeter (kg/m³)"
                      },
                      {
                            "value": "lbcuft",
                            "label": "Pounds per cubic foot (lb/cu ft)"
                      },
                      {
                            "value": "lbcuin",
                            "label": "Pounds per cubic inch (lb/cu in)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis g/cm³ (identisch mit kg/l und t/m³):
      let gcm3 = val;
      if (unit === 'kgm3') gcm3 = val / 1000;
      else if (unit === 'lbcuft') gcm3 = val * 0.01601846337396;
      else if (unit === 'lbcuin') gcm3 = val * 27.67990471019;
      
      const kgm3 = gcm3 * 1000;
      const lbcuft = gcm3 / 0.01601846337396;
      const kgl = gcm3;
      
      return {
        primary: { id: 'gcm3', label: 'Dichte in g/cm³ (bzw. kg/l)', value: gcm3, formattedValue: formatMeasure(gcm3, 4) + ' g/cm³', highlight: true },
        secondary: [
          { id: 'kgm3', label: 'SI-Einheit (kg/m³)', value: kgm3, formattedValue: formatMeasure(kgm3, 1) + ' kg/m³' },
          { id: 'lbcuft', label: 'Pounds per cubic foot (lb/ft³)', value: lbcuft, formattedValue: formatMeasure(lbcuft, 2) + ' lb/cu ft' },
          { id: 'waterComp', label: 'Vergleich zu flüssigem Wasser (1,0 g/cm³)', value: gcm3, formattedValue: gcm3 > 1.0 ? formatMeasure(gcm3, 2) + '-mal schwerer als Wasser (sinkt)' : 'leichter als Wasser (schwimmt)' },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen genau ' + formatMeasure(gcm3, 3) + ' g/cm³ bzw. ' + formatMeasure(kgm3, 0) + ' kg/m³ (' + formatMeasure(lbcuft, 1) + ' lb/cu ft).',
      };
    },
    formula: "1 g/cm³ = 1.000 kg/m³ = 1 kg/l = 62,428 lb/cu ft; ρ = m / V",
    formulaExplanation: "Dichte beschreibt das Verhältnis der Masse eines Körpers zu seinem Volumen. Wasser bei 4°C hat per Definition eine Dichte von exakt 1,000 g/cm³ (1.000 kg/m³).",
    workedExample: {
          "title": "Beispiel: Stahldichte 7.850 kg/m³ in g/cm³",
          "inputValues": [
                {
                      "label": "Dichte",
                      "value": "7.850 kg/m³"
                }
          ],
          "steps": [
                "g/cm³ = 7.850 / 1.000 = 7,85 g/cm³"
          ],
          "result": "7,85 g/cm³"
    },
    content: {
      intro: 'Dieser Dichterechner konvertiert Stoffdichten zwischen kg/m³, g/cm³ (= kg/l) sowie imperialen pounds per cubic foot (lb/ft³) und pounds per cubic inch (lb/in³).',
      details: '1 g/cm³ = 1.000 kg/m³ = 1 kg/Liter. Reines flüssiges Wasser besitzt bei 4 °C (Dichteanomalie) seine höchste Dichte von exakt 1.000 kg/m³ (1 g/cm³). Metalle wie Gold erreichen 19,3 g/cm³, Blei 11,3 g/cm³.',
    },
    faqs: [
      { question: 'Warum schwimmt Eis auf flüssigem Wasser?', answer: 'Wegen der Dichteanomalie: Die hexagonale Kristallstruktur von Eis benötigt mehr Raum; Eis hat mit ca. 0,917 g/cm³ eine geringere Dichte als flüssiges Wasser und treibt daher oben.' },
      { question: 'Wie viel wiegt ein 10-Liter-Eimer voll Sand im Vergleich zu Wasser?', answer: 'Wasser wiegt genau 10 kg; trockener Sand hat eine Dichte von ca. 1,6 g/cm³, der Eimer wiegt somit ca. 16 Kilogramm.' },
    ],
    relatedSlugs: ['viskositaet-umrechner', 'gewicht-masse-umrechner', 'volumen-umrechner', 'kies-splitt-rechner'],
  },
  {
    id: "drehzahl-umfangsgeschwindigkeit-rechner",
    slug: "drehzahl-umfangsgeschwindigkeit-rechner",
    name: "Drehzahl- & Schnittgeschwindigkeits-Rechner (U/min, RPM in m/s & m/min)",
    shortName: "Drehzahl & Schnitt",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Drehzahl Rechner – RPM & Umfangsgeschwindigkeit berechnen',
    metaDescription: 'Berechnen Sie die Schnittgeschwindigkeit und Umfangsgeschwindigkeit v in m/min und m/s aus Werkzeugdurchmesser d (mm) und Drehzahl n (U/min / RPM).',
    h1: 'Drehzahl Rechner – Schnittgeschwindigkeit & RPM berechnen',
    shortDescription: 'Ermittelt Schnittgeschwindigkeit und Umfangsgeschwindigkeit aus Drehzahl.',
    searchKeywords: ["drehzahl rechner schnittgeschwindigkeit formel","rpm in m s umrechnen durchmesser","v pi d n durch 1000 schnittgeschwindigkeit bohren","umfangsgeschwindigkeit berechnen"],
    inputs: [
          {
                "id": "diameterMm",
                "label": "Werkzeug- / Raddurchmesser (d)",
                "type": "number",
                "defaultValue": 125,
                "min": 0.1,
                "max": 5000,
                "step": 1,
                "unit": "mm"
          },
          {
                "id": "rpm",
                "label": "Drehzahl (n)",
                "type": "number",
                "defaultValue": 6000,
                "min": 1,
                "max": 200000,
                "step": 100,
                "unit": "U/min (RPM)"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const dMm = inputs.diameterMm !== undefined && inputs.diameterMm !== '' ? Math.max(0, Number(inputs.diameterMm) || 0) : 125;
      const n = inputs.rpm !== undefined && inputs.rpm !== '' ? Math.max(0, Number(inputs.rpm) || 0) : 6000;

      // Schnittgeschwindigkeit v_c in m/min: v = (pi * d * n) / 1000
      const vMMin = (Math.PI * dMm * n) / 1000;
      // In m/s: v / 60
      const vMS = vMMin / 60;
      // In km/h:
      const vKmh = vMS * 3.6;
      // Winkelgeschwindigkeit omega in rad/s: omega = 2 * pi * (n / 60)
      const omega = (2 * Math.PI * n) / 60;

      return {
        primary: { id: 'vc', label: 'Schnittgeschwindigkeit (v_c)', value: vMMin, formattedValue: formatMeasure(vMMin, 1) + ' m/min', highlight: true },
        secondary: [
          { id: 'vms', label: 'Umfangsgeschwindigkeit in m/s', value: vMS, formattedValue: formatMeasure(vMS, 2) + ' m/s' },
          { id: 'vkmh', label: 'Umfangsgeschwindigkeit in km/h', value: vKmh, formattedValue: formatMeasure(vKmh, 1) + ' km/h' },
          { id: 'omega', label: 'Winkelgeschwindigkeit (ω)', value: omega, formattedValue: formatMeasure(omega, 1) + ' rad/s' },
        ],
        summaryText: 'Bei ' + dMm + ' mm Durchmesser und ' + n + ' U/min rotiert der Außenrand mit einer Schnittgeschwindigkeit von ' + formatMeasure(vMMin, 1) + ' m/min (' + formatMeasure(vMS, 1) + ' m/s bzw. ' + formatMeasure(vKmh, 0) + ' km/h).',
      };
    },
    formula: "v = (π × d × n) / 1.000 (m/min); v (m/s) = v / 60; ω = 2π × (n / 60)",
    formulaExplanation: "In der Zerspanungstechnik (Bohren, Fräsen, Drehen, Schleifen) ist die Schnittgeschwindigkeit v_c die entscheidende Größe zur Bestimmung der Standzeit und Spanabnahme.",
    workedExample: {
          "title": "Beispiel: Winkelschleifer 125 mm Trennscheibe bei 11.000 U/min",
          "inputValues": [
                {
                      "label": "Durchmesser",
                      "value": "125 mm"
                },
                {
                      "label": "Drehzahl",
                      "value": "11.000 RPM"
                }
          ],
          "steps": [
                "v = (π × 125 × 11.000) / 1.000 = 4.319,7 m/min",
                "v in m/s = 4.319,7 / 60 ≈ 72,0 m/s (Zulässig: max. 80 m/s)"
          ],
          "result": "72,0 m/s Umfangsgeschwindigkeit"
    },
    content: {
      intro: 'Dieser Rechner verknüpft Rotationsdrehzahl in U/min mit dem Außendurchmesser zur Berechnung der Umfangs- und Schnittgeschwindigkeit in m/s für Sägeblätter, Bohrer und Fräser.',
      details: 'Umfangsgeschwindigkeit v in m/s = (π · d · n) / 60.000 mit d in mm und n in U/min. Ein Trennschleifer (Flex) mit 230-mm-Scheibe bei 6.600 U/min erreicht eine Umfangsgeschwindigkeit von ca. 80 m/s (knapp 290 km/h) an den Schleifkörnern.',
    },
    faqs: [
      { question: 'Warum ist die maximale Schnittgeschwindigkeit bei Werkzeugen strikt begrenzt?', answer: 'Überschreitet die Fliehkraft die Festigkeit der Scheibe, kann sie explosionsartig bersten; die zulässige Umfangsgeschwindigkeit ist deshalb auf jeder Scheibe aufgedruckt, bei Trennscheiben für Winkelschleifer meist 80 m/s.' },
      { question: 'Wie berechnet man die optimale Drehzahl für einen Bohrer in Metall?', answer: 'Drehzahl n = (Schnittgeschwindigkeit v_c in m/min · 1.000) / (pi · Bohrerdurchmesser d in mm).' },
    ],
    relatedSlugs: ['geschwindigkeit-umrechner', 'drehmoment-umrechner', 'leistung-umrechner'],
  },
  {
    id: "beleuchtungsstaerke-lux-lumen-rechner",
    slug: "beleuchtungsstaerke-lux-lumen-rechner",
    name: "Lux- & Lumen-Rechner (Beleuchtungsstärke für Wohn- & Arbeitsräume)",
    shortName: "Lux- & Lumen-Rechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Lux & Lumen Rechner – Beleuchtungsstärke',
    metaDescription: 'Berechnen Sie den benötigten Lichtstrom in Lumen nach Raumfläche in m² und Beleuchtungsstärke nach DIN EN 12464 (z. B. Küche 300 lx, Büro 500 lx).',
    h1: 'Lux & Lumen Rechner – Wie viele Lumen brauche ich pro Raum?',
    shortDescription: 'Berechnet den Lumen-Bedarf nach Raumfläche und DIN EN 12464.',
    searchKeywords: ["lux in lumen umrechnen formel","wieviel lumen pro m2 wohnzimmer kueche buero","beleuchtungsstaerke din en 12464 lux","lumen watt led rechner"],
    inputs: [
          {
                "id": "roomAreaM2",
                "label": "Raumfläche",
                "type": "number",
                "defaultValue": 20,
                "min": 1,
                "max": 1000,
                "step": 1,
                "unit": "m²"
          },
          {
                "id": "roomType",
                "label": "Raumnutzung & empfohlene Beleuchtungsstärke",
                "type": "select",
                "defaultValue": "living",
                "options": [
                      {
                            "value": "living",
                            "label": "Wohnzimmer / Schlafzimmer (Grundlicht ca. 100 Lux)"
                      },
                      {
                            "value": "kitchen",
                            "label": "Küche / Badezimmer / Flur (ca. 250 bis 300 Lux)"
                      },
                      {
                            "value": "office",
                            "label": "Homeoffice / Schreibtisch DIN EN 12464 (min. 500 Lux)"
                      },
                      {
                            "value": "workshop",
                            "label": "Werkstatt / Feinarbeit (ca. 750 bis 1.000 Lux)"
                      }
                ]
          },
          {
                "id": "efficiencyLmW",
                "label": "LED-Lichtausbeute (Lumen pro Watt)",
                "type": "number",
                "defaultValue": 100,
                "min": 50,
                "max": 200,
                "step": 10,
                "unit": "lm/W"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const a = inputs.roomAreaM2 !== undefined && inputs.roomAreaM2 !== '' ? Math.max(0, Number(inputs.roomAreaM2) || 0) : 20;
      const lmW = inputs.efficiencyLmW !== undefined && inputs.efficiencyLmW !== '' ? Math.max(1, Number(inputs.efficiencyLmW) || 1) : 100;

      let luxReq = 100;
      if (inputs.roomType === 'kitchen') luxReq = 300;
      else if (inputs.roomType === 'office') luxReq = 500;
      else if (inputs.roomType === 'workshop') luxReq = 800;

      // Bei diffuser Raumbeleuchtung rechnet man mit einem Nutzungsgrad von ca. 0.65 (Wandreflexion etc.)
      const utilizationFactor = 0.65;
      const totalLumenReq = Math.round((a * luxReq) / utilizationFactor);
      const ledWatts = lmW > 0 ? Math.round(totalLumenReq / lmW) : 0;
      const lampsCount800lm = Math.ceil(totalLumenReq / 806); // 806 lm ≈ klassische 60W Glühbirne

      return {
        primary: { id: 'lumen', label: 'Empfohlener Gesamt-Lichtstrom', value: totalLumenReq, formattedValue: formatMeasure(totalLumenReq, 0) + ' Lumen (lm)', highlight: true },
        secondary: [
          { id: 'ledWatts', label: 'Elektrische LED-Leistung ca.', value: ledWatts, formattedValue: 'ca. ' + ledWatts + ' Watt' },
          { id: 'standardBulbs', label: 'Entspricht LED-Leuchtmitteln (à 806 lm / 60W)', value: lampsCount800lm, formattedValue: lampsCount800lm + ' Lampen' },
          { id: 'luxLevel', label: 'Ziel-Beleuchtungsstärke', value: luxReq, formattedValue: luxReq + ' Lux (lx = lm/m²)' },
        ],
        summaryText: 'Für ' + a + ' m² Fläche (' + luxReq + ' Lux Ziel) benötigen Sie insgesamt rund ' + formatMeasure(totalLumenReq, 0) + ' Lumen Lichtstrom, was ca. ' + ledWatts + ' W moderner LED-Beleuchtung entspricht.',
      };
    },
    formula: "Lumen (lm) = (Fläche in m² × Beleuchtungsstärke in Lux) / Nutzungsgrad; 1 Lux = 1 Lumen / m²",
    formulaExplanation: "Lumen beziffert die gesamte von einer Lampe abgestrahlte Lichtmenge. Lux beziffert, wie viel von diesem Licht tatsächlich auf einer Fläche (z. B. auf dem Schreibtisch) ankommt.",
    workedExample: {
          "title": "Beispiel: 20 m² Homeoffice mit 500 Lux nach DIN EN 12464",
          "inputValues": [
                {
                      "label": "Fläche",
                      "value": "20 m²"
                },
                {
                      "label": "Ziel",
                      "value": "500 Lux"
                }
          ],
          "steps": [
                "Lichtstrom = (20 m² × 500 lx) / 0,65 ≈ 15.385 Lumen",
                "LED-Leistung (100 lm/W) = ca. 154 Watt aufgeteilt auf mehrere Lichtquellen"
          ],
          "result": "ca. 15.000 Lumen"
    },
    content: {
      intro: 'Dieser lichttechnische Rechner transformiert den Lichtstrom einer Lampe in Lumen (lm) in die resultierende Beleuchtungsstärke in Lux (lx) auf einer Zielfläche.',
      details: '1 Lux = 1 Lumen pro Quadratmeter (lx = lm / m²). Nach der Arbeitsstättenverordnung (ASR A3.4) sind für normale Büroarbeitsplätze mindestens 500 Lux, für feine technische Zeichnungen mindestens 750 bis 1.000 Lux vorgeschrieben.',
    },
    faqs: [
      { question: 'Wie viel Lux liefert das natürliche Sonnenlicht im Freien?', answer: 'An einem sonnigen Sommertag erreicht die Beleuchtungsstärke bis zu 100.000 Lux; an einem trüben Wintertag ca. 3.000 bis 5.000 Lux; Vollmondlicht liefert nur ca. 0,25 Lux.' },
      { question: 'Wie viele LED-Lumen benötigt man für ein 20 m² großes Wohnzimmer?', answer: 'Für stimmungsvolle Wohnraumbeleuchtung (ca. 150 Lux) werden 150 lx × 20 m² = ca. 3.000 Lumen Gesamtlichtstrom aus verschiedenen Lampen benötigt.' },
    ],
    relatedSlugs: ['leistung-umrechner', 'energie-arbeit-umrechner', 'stromkostenrechner'],
  },
  {
    id: "elektrische-ladung-kapazitaet-rechner",
    slug: "elektrische-ladung-kapazitaet-rechner",
    name: "Akku-Kapazitäts- & Ladungs-Rechner (mAh, Ah in Wh & Coulomb)",
    shortName: "Akku Kapazität-Rechner",
    category: "einheiten",
    subcategory: "Informatik & Digital",
    metaTitle: 'Akku Kapazität Rechner – mAh in Wh, Wattstunden',
    metaDescription: 'Rechnen Sie die Akkukapazität um zwischen Milliamperestunden (mAh), Amperestunden (Ah), Wattstunden (Wh) nach Akkuspannung (z. B. 3,7 V Li-Ion, 12 V Blei).',
    h1: 'Akku Kapazität Rechner – mAh in Wh & Wattstunden ermitteln',
    shortDescription: 'Konvertiert mAh und Ah in Wattstunden (Wh) nach Zellenspannung.',
    searchKeywords: ["mah in wh umrechnen formel akku powerbank","amperestunden in wattstunden rechner 12v 3 7v","akku kapazitaet coulomb berechnen","powerbank flugzeug grenze 100 wh"],
    inputs: [
          {
                "id": "capacityMah",
                "label": "Kapazität in Milliamperestunden (mAh)",
                "type": "number",
                "defaultValue": 10000,
                "min": 1,
                "max": 10000000,
                "step": 100,
                "unit": "mAh"
          },
          {
                "id": "voltageV",
                "label": "Akkuspannung (Nennspannung)",
                "type": "select",
                "defaultValue": "3.7",
                "options": [
                      {
                            "value": "3.7",
                            "label": "3,7 V (Standard Li-Ion / Smartphone / Powerbank)"
                      },
                      {
                            "value": "3.85",
                            "label": "3,85 V (High-Voltage Li-Polymer)"
                      },
                      {
                            "value": "1.2",
                            "label": "1,2 V (NiMH Akku AA / AAA)"
                      },
                      {
                            "value": "12.0",
                            "label": "12,0 V (Autobatterie / Blei-Gel)"
                      },
                      {
                            "value": "36.0",
                            "label": "36,0 V (Standard E-Bike Akku)"
                      },
                      {
                            "value": "48.0",
                            "label": "48,0 V (Großer E-Bike / Solarspeicher)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const mah = Number(inputs.capacityMah) || 0;
      const v = Number(inputs.voltageV) || 3.7;
      
      // Amperestunden Ah:
      const ah = mah / 1000;
      // Wattstunden Wh = Ah * V
      const wh = ah * v;
      // Coulomb C = A * s = Ah * 3600
      const coulomb = ah * 3600;
      
      const planeAllowed = wh <= 100;
      
      return {
        primary: { id: 'wh', label: 'Energieinhalt in Wattstunden (Wh)', value: wh, formattedValue: formatMeasure(wh, 2) + ' Wh', highlight: true },
        secondary: [
          { id: 'ah', label: 'Kapazität in Amperestunden (Ah)', value: ah, formattedValue: formatMeasure(ah, 3) + ' Ah' },
          { id: 'coulomb', label: 'Elektrische Ladung in Coulomb (C)', value: coulomb, formattedValue: formatMeasure(coulomb, 0) + ' C (A·s)' },
          { id: 'flightCheck', label: 'Handgepäck im Flugzeug erlaubt?', value: planeAllowed ? 1 : 0, formattedValue: planeAllowed ? 'Ja (unter 100 Wh IATA-Limit)' : 'Nur mit Sondergenehmigung (> 100 Wh)' },
        ],
        summaryText: 'Ein Akku mit ' + formatMeasure(mah, 0) + ' mAh bei ' + v + ' V speichert genau ' + formatMeasure(wh, 2) + ' Wh Energie (' + formatMeasure(ah, 2) + ' Ah bzw. ' + formatMeasure(coulomb, 0) + ' Coulomb).',
      };
    },
    formula: "Wh = (mAh / 1.000) × Volt; Ah = mAh / 1.000; 1 Coulomb = 1 A × 1 s",
    formulaExplanation: "Erst durch Multiplikation der Ladung (Ah) mit der elektrischen Spannung (V) erhält man den echten physikalischen Energieinhalt in Wattstunden (Wh).",
    workedExample: {
          "title": "Beispiel: 20.000 mAh Smartphone-Powerbank (3,7 V Li-Ion)",
          "inputValues": [
                {
                      "label": "Kapazität",
                      "value": "20.000 mAh"
                },
                {
                      "label": "Spannung",
                      "value": "3,7 V"
                }
          ],
          "steps": [
                "Ah = 20.000 / 1.000 = 20 Ah",
                "Wh = 20 Ah × 3,7 V = 74,0 Wh (unter dem 100 Wh Flugzeuglimit)"
          ],
          "result": "74,0 Wh"
    },
    content: {
      intro: 'Dieser Elektro-Rechner transformiert Kapazitäten und elektrische Ladungsmengen zwischen Farad (F), Milliamperestunden (mAh), Amperestunden (Ah) und Coulomb (C).',
      details: '1 Coulomb = 1 Amperesekunde (A·s). 1 Amperestunde (Ah) = 3.600 Coulomb. Ein Smartphone-Akku mit 5.000 mAh speichert bei einer Nennspannung von 3,7 Volt eine Energie von 18,5 Wattstunden (Wh).',
    },
    faqs: [
      { question: 'Wie rechnet man mAh in Wattstunden (Wh) für Powerbanks im Flugzeug um?', answer: 'Wattstunden = (Kapazität in mAh · Zellspannung in Volt) / 1.000. Die IATA-Grenze für Handgepäck liegt meist bei 100 Wh (ca. 27.000 mAh bei 3,7 V).' },
      { question: 'Was ist die Einheit Farad bei Kondensatoren?', answer: 'Ein Kondensator hat eine Kapazität von 1 Farad, wenn das Laden mit einer Ladung von 1 Coulomb eine Spannung von 1 Volt erzeugt (C = Q / U).' },
    ],
    relatedSlugs: ['energie-arbeit-umrechner', 'leistung-umrechner', 'stromkostenrechner'],
  },
  {
    id: "radioaktivitaet-strahlendosis-rechner",
    slug: "radioaktivitaet-strahlendosis-rechner",
    name: "Strahlendosis-Umrechner (Sievert, Millisievert, Mikrosievert & rem)",
    shortName: "Strahlendosis-Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Strahlendosis umrechnen – Sv, mSv, µSv & rem',
    metaDescription: 'Rechnen Sie Äquivalentdosen um zwischen Sievert (Sv), Millisievert (mSv), Mikrosievert (µSv) und rem, mit Tabelle für Dosisleistungen in µSv/h pro Jahr.',
    h1: 'Strahlendosis umrechnen – Sievert, mSv, µSv & rem',
    shortDescription: 'Konvertiert Äquivalentdosen zwischen Sv, mSv, µSv und rem.',
    searchKeywords: ["sievert in millisievert mikrosievert umrechnen","mikrosievert pro stunde in millisievert pro jahr","rem in sievert umrechnen","natuerliche strahlenbelastung deutschland msv"],
    inputs: [
          {
                "id": "inputValue",
                "label": "Dosiswert",
                "type": "number",
                "defaultValue": 2.1,
                "min": 0.000001,
                "max": 1000000,
                "step": 0.1,
                "unit": "Dosis"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit (Äquivalentdosis)",
                "type": "select",
                "defaultValue": "msv",
                "options": [
                      {
                            "value": "msv",
                            "label": "Millisievert (mSv = 0,001 Sv)"
                      },
                      {
                            "value": "usv",
                            "label": "Mikrosievert (µSv = 10⁻⁶ Sv)"
                      },
                      {
                            "value": "sv",
                            "label": "Sievert (Sv)"
                      },
                      {
                            "value": "rem",
                            "label": "Rem (rem = 0,01 Sv)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis Sievert (Sv):
      let sv = val / 1000;
      if (unit === 'sv') sv = val;
      else if (unit === 'usv') sv = val / 1000000;
      else if (unit === 'rem') sv = val * 0.01;
      
      const msv = sv * 1000;
      const usv = sv * 1000000;
      const rem = sv / 0.01;
      
      // Vergleich mit typischen Dosen:
      let comparison = 'Geringe Strahlendosis';
      if (msv <= 0.0001) comparison = 'Entspricht etwa dem Essen einer Banane (ca. 0,1 µSv)';
      else if (msv <= 0.1) comparison = 'Entspricht einer Zahn-Röntgenaufnahme (ca. 5 µSv)';
      else if (msv <= 2.5) comparison = 'Entspricht etwa der natürlichen Jahresdosis in Deutschland (ca. 2,1 mSv/Jahr)';
      else if (msv <= 10) comparison = 'Entspricht einem Ganzkörper-CT (ca. 8-10 mSv)';
      else if (msv <= 20) comparison = 'Gesetzlicher Jahresgrenzwert für beruflich strahlenexponierte Personen (20 mSv/Jahr)';
      else comparison = 'Sehr hohe Dosis (ab 1.000 mSv akute Strahlenkrankheit)';
      
      return {
        primary: { id: 'msv', label: 'Äquivalentdosis in Millisievert (mSv)', value: msv, formattedValue: formatMeasure(msv, 4) + ' mSv', highlight: true },
        secondary: [
          { id: 'usv', label: 'Mikrosievert (µSv)', value: usv, formattedValue: formatMeasure(usv, 2) + ' µSv' },
          { id: 'sv', label: 'Sievert (Sv)', value: sv, formattedValue: formatMeasure(sv, 6) + ' Sv' },
          { id: 'rem', label: 'Rem (historisch)', value: rem, formattedValue: formatMeasure(rem, 3) + ' rem' },
          { id: 'context', label: 'Medizinische & alltägliche Einordnung', value: 0, formattedValue: comparison },
        ],
        summaryText: formatMeasure(val, 4) + ' ' + unitLabel(unit) + ' entsprechen ' + formatMeasure(msv, 3) + ' mSv (' + formatMeasure(usv, 1) + ' µSv). ' + comparison + '.',
      };
    },
    formula: "1 Sv = 1.000 mSv = 1.000.000 µSv = 100 rem; 1 Bq = 1 Zerfall/s; 1 Ci = 3,7 × 10¹⁰ Bq",
    formulaExplanation: "Becquerel (Bq) misst die Aktivität der Quelle. Gray (Gy) misst die absorbierte physikalische Energiedosis (J/kg). Sievert (Sv) bewertet die biologische Schadwirkung auf menschliches Gewebe.",
    workedExample: {
          "title": "Beispiel: CT-Scan des Brustkorbs mit 7 mSv in Mikrosievert",
          "inputValues": [
                {
                      "label": "Dosis",
                      "value": "7 mSv"
                }
          ],
          "steps": [
                "µSv = 7 × 1.000 = 7.000 µSv (entspricht ca. 3 Jahren natürlicher Hintergrundstrahlung)"
          ],
          "result": "7.000 µSv"
    },
    content: {
      intro: 'Dieser Strahlenschutzrechner rechnet Äquivalentdosen zwischen Sievert (Sv), Millisievert (mSv), Mikrosievert (µSv) und der älteren Einheit rem um und ordnet den Wert ein.',
      details: '1 Becquerel entspricht einem Atomzerfall pro Sekunde. Das Sievert bewertet die biologische Schädigungswirkung auf menschliches Gewebe: Die durchschnittliche natürliche Strahlenbelastung in Deutschland beträgt ca. 2,1 mSv pro Person und Jahr.',
    },
    faqs: [
      { question: 'Wie viel Strahlung verursacht ein Langstreckenflug nach New York?', answer: 'Durch die Höhenstrahlung in 10 bis 12 km Höhe beträgt die Dosis eines Hin- und Rückflugs Frankfurt–New York nach Angaben des Bundesamts für Strahlenschutz etwa 0,12 Millisievert (rund 120 µSv). Je nach Sonnenaktivität und Flughöhe schwankt der Wert.' },
      { question: 'Welcher gesetzliche Dosisgrenzwert gilt für beruflich strahlenexponierte Personen?', answer: 'Nach § 78 Strahlenschutzgesetz (StrlSchG) maximal 20 Millisievert effektive Dosis pro Kalenderjahr.' },
    ],
    relatedSlugs: ['energie-arbeit-umrechner', 'zeit-umrechner', 'gewicht-masse-umrechner'],
  },
  {
    id: "viskositaet-umrechner",
    slug: "viskositaet-umrechner",
    name: "Viskosität Umrechner (Dynamische mPa·s / cP & Kinematische cSt)",
    shortName: "Viskosität Umrechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Viskosität Umrechner – mPa·s in Centipoise & Stokes',
    metaDescription: 'Rechnen Sie Viskositäten von Flüssigkeiten, Ölen und Farben um: Dynamische Viskosität (Pa·s, mPa·s, Centipoise cP) und kinematische Viskosität (mm²/s, cSt).',
    h1: 'Viskosität Umrechner – mPa·s, Centipoise & Centistokes',
    shortDescription: 'Konvertiert dynamische (mPa·s, cP) und kinematische Viskosität (cSt).',
    searchKeywords: ["viskositaet umrechner mpa s centipoise cp","kinematische viskositaet centistokes cst mm2 s","viskositaet motoroel getriebeoel wasser","pascal sekunden in centipoise umrechnen"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"mpas": "mPa·s", "pas": "Pa·s", "cp": "cP", "poise": "P"} },
                "label": "Viskositätswert",
                "type": "number",
                "defaultValue": 100,
                "min": 0.001,
                "max": 100000000,
                "step": 1,
                "unit": "Viskosität"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangseinheit (Dynamische Viskosität)",
                "type": "select",
                "defaultValue": "mpas",
                "options": [
                      {
                            "value": "mpas",
                            "label": "Millipascalsekunden (mPa·s = cP)"
                      },
                      {
                            "value": "pas",
                            "label": "Pascalsekunden (Pa·s = 1.000 mPa·s)"
                      },
                      {
                            "value": "cp",
                            "label": "Centipoise (cP)"
                      },
                      {
                            "value": "poise",
                            "label": "Poise (P = 100 cP)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis mPa·s (exakt 1:1 identisch mit cP):
      let mpas = val;
      if (unit === 'pas') mpas = val * 1000;
      else if (unit === 'poise') mpas = val * 100;
      
      const pas = mpas / 1000;
      const cp = mpas;
      const poise = mpas / 100;
      
      // Typische Vergleichsflüssigkeiten:
      let example = 'Vergleichbar mit leichtem Motoröl';
      if (mpas <= 1.2) example = 'Vergleichbar mit Wasser bei 20°C (ca. 1,0 mPa·s)';
      else if (mpas <= 10) example = 'Etwas zähflüssiger als Wasser, etwa wie Milch (ca. 2 mPa·s bei Raumtemperatur)';
      else if (mpas <= 150) example = 'Vergleichbar mit Olivenöl (ca. 80 mPa·s) oder SAE 30 Motoröl';
      else if (mpas <= 1500) example = 'Vergleichbar mit flüssigem Honig oder Glycerin (ca. 1.000-1.500 mPa·s)';
      else if (mpas <= 10000) example = 'Vergleichbar mit Mayonnaise oder Wandfarbe';
      else example = 'Vergleichbar mit Erdnussbutter oder Zahnpasta (> 30.000 mPa·s)';
      
      return {
        primary: { id: 'mpas', label: 'Dynamische Viskosität in mPa·s', value: mpas, formattedValue: formatMeasure(mpas, 2) + ' mPa·s', highlight: true },
        secondary: [
          { id: 'cp', label: 'Centipoise (cP = mPa·s)', value: cp, formattedValue: formatMeasure(cp, 2) + ' cP' },
          { id: 'pas', label: 'Pascalsekunden (Pa·s)', value: pas, formattedValue: formatMeasure(pas, 4) + ' Pa·s' },
          { id: 'comparison', label: 'Praktischer Alltagsvergleich', value: 0, formattedValue: example },
        ],
        summaryText: formatMeasure(val, 3) + ' ' + (({ mpas: 'mPa·s', pas: 'Pa·s', cp: 'cP', poise: 'P' } as Record<string, string>)[unit] ?? 'mPa·s') + ' entsprechen ' + formatMeasure(mpas, 1) + ' mPa·s (exakt gleich ' + formatMeasure(cp, 1) + ' Centipoise). ' + example + '.',
      };
    },
    formula: "1 mPa·s = 1 cP (Centipoise); 1 Pa·s = 1.000 mPa·s = 10 Poise; ν = η / ρ",
    formulaExplanation: "Viskosität ist das Maß für die Zähflüssigkeit eines Fluids. Je höher die Viskosität, desto dickflüssiger ist das Material und desto langsamer fließt es.",
    workedExample: {
          "title": "Beispiel: Honig mit 1,2 Pa·s in mPa·s und Centipoise",
          "inputValues": [
                {
                      "label": "Viskosität",
                      "value": "1,2 Pa·s"
                }
          ],
          "steps": [
                "mPa·s = 1,2 × 1.000 = 1.200 mPa·s",
                "Centipoise = 1.200 cP"
          ],
          "result": "1.200 mPa·s (1.200 cP)"
    },
    content: {
      intro: 'Dieser Strömungsrechner transformiert die dynamische Viskosität von Fluiden und Schmierölen zwischen Pascalsekunden (Pa·s), Millipascalsekunden (mPa·s), Centipoise (cP) und Poise (P).',
      details: 'Kinematische Viskosität nu = Dynamische Viskosität eta / Dichte rho. Wasser bei 20 °C besitzt eine dynamische Viskosität von ca. 1,0 mPa·s (1 cP); Motoröl 10W-40 liegt bei ca. 100 bis 200 mPa·s.',
    },
    faqs: [
      { question: 'Wie ändert sich die Viskosität von Flüssigkeiten bei Erwärmung?', answer: 'Bei fast allen Flüssigkeiten sinkt die Viskosität bei Erwärmung drastisch (sie werden dünnflüssiger); bei Gasen steigt die Viskosität hingegen bei höherer Temperatur leicht an.' },
      { question: 'Was bedeuten die Zahlen bei Motoröl wie 5W-30?', answer: 'Die Zahl vor dem W (Winter) gibt das Kaltfließverhalten bei Minustemperaturen an; die hintere Zahl die Hochtemperatur-Viskosität bei 100 °C Betriebstemperatur nach SAE J300.' },
    ],
    relatedSlugs: ['dichte-umrechner', 'druck-umrechner', 'temperatur-umrechner'],
  },
  {
    id: "schuhe-kleidergroessen-umrechner",
    slug: "schuhe-kleidergroessen-umrechner",
    name: "Schuhgrößen Umrechner (EU, US, UK & Fußlänge in cm)",
    shortName: "Schuhgrößen Umrechner",
    category: "einheiten",
    subcategory: "Alltag & Kleidung",
    metaTitle: 'Schuhgrößen Umrechner – EU in US, UK',
    metaDescription: 'Rechnen Sie Schuhgrößen für Damen, Herren und Kinder um: Deutsche/EU-Größe (35 bis 48), US Men, US Women, UK-Größe und Fußlänge in cm (Mondopoint).',
    h1: 'Schuhgrößen Umrechner – EU, US, UK & cm sofort ermitteln',
    shortDescription: 'Konvertiert Schuhgrößen zwischen EU, US, UK und Fußlänge in cm.',
    searchKeywords: ["schuhgroessen umrechner eu in us uk","schuhgroesse us herren damen tabelle","fusslaenge in schuhgroesse cm mondopoint","deutsche schuhgroesse 42 us"],
    inputs: [
          {
                "id": "euSize",
                "label": "EU / Deutsche Schuhgröße",
                "type": "number",
                "defaultValue": 42,
                "min": 20,
                "max": 52,
                "step": 0.5,
                "unit": "EU"
          },
          {
                "id": "gender",
                "label": "Zielgruppe",
                "type": "select",
                "defaultValue": "men",
                "options": [
                      {
                            "value": "men",
                            "label": "Herren / Unisex"
                      },
                      {
                            "value": "women",
                            "label": "Damen"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const eu = inputs.euSize !== undefined && inputs.euSize !== '' ? Number(inputs.euSize) : 42;
      const isMen = inputs.gender !== 'women';
      
      if (eu <= 0 || isNaN(eu)) {
        return {
          primary: { id: 'usSize', label: isMen ? 'US Herren Größe' : 'US Damen Größe', value: 0, formattedValue: 'Ungültig' },
          error: 'Bitte geben Sie eine gültige Schuhgröße größer als 0 ein.',
        };
      }
      
      // Pariser Stich: 1 EU-Größe = 2/3 cm = 6.67 mm
      // Fußlänge in cm = (EU - 1,5) * (2/3), umgekehrt EU = 1,5 * Fußlänge + 1,5
      const footLengthCm = ((eu - 1.5) * 2) / 3;
      
      // UK Größe (Näherung): (EU - 31,5) * 0,75
      // Hintergrund: UK = 3 * Leistenlänge in Zoll - 25 (wird hier nicht verwendet)
      const uk = (eu - 31.5) * 0.75;
      
      // US Men ≈ UK + 0.5 bis 1.0 (meist UK + 0.5)
      const usMen = uk + 0.5;
      // US Women ≈ US Men + 1.5 (bzw. UK + 2.0)
      const usWomen = uk + 2.0;
      
      const usResult = isMen ? usMen : usWomen;
      
      return {
        primary: { id: 'usSize', label: isMen ? 'US Herren Größe' : 'US Damen Größe', value: usResult, formattedValue: 'US ' + formatMeasure(usResult, 1), highlight: true },
        secondary: [
          { id: 'ukSize', label: 'UK Größe', value: uk, formattedValue: 'UK ' + formatMeasure(uk, 1) },
          { id: 'footCm', label: 'Empfohlene Fußlänge (Mondopoint)', value: footLengthCm, formattedValue: formatMeasure(footLengthCm, 1) + ' cm' },
          { id: 'parisPoint', label: 'Pariser Stich (EU-Maß)', value: eu, formattedValue: 'EU ' + eu },
        ],
        summaryText: 'EU-Schuhgröße ' + eu + ' entspricht bei ' + (isMen ? 'Herren' : 'Damen') + ' ca. US ' + formatMeasure(usResult, 1) + ', UK ' + formatMeasure(uk, 1) + ' und einer Fußlänge von ca. ' + formatMeasure(footLengthCm, 1) + ' cm.',
      };
    },
    formula: "Fußlänge (cm) ≈ (EU - 1,5) × 2/3; US Men ≈ (EU - 31,5) × 0,75 + 0,5",
    formulaExplanation: "Das kontinentaleuropäische Schuhgrößensystem basiert auf dem Pariser Stich (1 Stich = 2/3 cm ≈ 6,67 mm). Das britische und US-amerikanische System basiert auf Gerstenkörnern (Barleycorn = 1/3 Zoll).",
    workedExample: {
          "title": "Beispiel: Deutsche Schuhgröße 42 für Herren",
          "inputValues": [
                {
                      "label": "EU Größe",
                      "value": "42"
                },
                {
                      "label": "Zielgruppe",
                      "value": "Herren"
                }
          ],
          "steps": [
                "UK = (42 - 31,5) × 0,75 = 7,875 ≈ 7,9",
                "US Men = 7,875 + 0,5 = 8,375 ≈ 8,4",
                "Fußlänge = (42 - 1,5) × 2 / 3 = 27,0 cm"
          ],
          "result": "US 8,4 / UK 7,9 (27,0 cm Fußlänge)"
    },
    content: {
      intro: 'Dieser Größenumrechner gleicht Schuhgrößen zwischen EU (Paris-Stich), US, UK und Fußlänge in Zentimetern (Mondopoint) ab.',
      details: 'Die europäische Schuhgröße basiert auf dem Pariser Stich (1 Stich = 2/3 cm ≈ 6,67 mm): Der Rechner verwendet die Näherung EU-Größe = 1,5 × Fußlänge in cm + 1,5. Eine Fußlänge von 27 cm entspricht damit EU-Größe 42 (1,5 × 27 + 1,5 = 42).',
    },
    faqs: [
      { question: 'Warum fallen Schuhgrößen verschiedener Hersteller so unterschiedlich aus?', answer: 'Weil Hersteller unterschiedliche Leistenformen verwenden und US/UK-Größen oft mit gerundeten Umrechnungsfaktoren in EU-Größen übersetzen.' },
      { question: 'Was ist das Mondopoint-System?', answer: 'Das internationale ISO-9407-Normsystem für Schuhe (z. B. bei Skischuhen und Bundeswehr): Es gibt schlicht die reale Fußlänge und Fußbreite direkt in Millimetern an.' },
    ],
    relatedSlugs: ['laengen-umrechner', 'zoll-in-cm-rechner', 'gewicht-masse-umrechner', 'ringgroesse-umrechner'],
  },
  {
    id: "papierformat-din-rechner",
    slug: "papierformat-din-rechner",
    name: "Papierformat-DIN-Rechner (DIN A0 bis A8 Maße & Blattgewicht in Gramm)",
    shortName: "Papierformat DIN",
    category: "einheiten",
    subcategory: "Geometrische Maße",
    metaTitle: 'DIN A4 Maße & alle Papierformate von A0 bis A8',
    metaDescription: 'DIN A4 ist 210 × 297 mm, A3 297 × 420 mm, A5 148 × 210 mm: alle A-Formate nach ISO 216 in mm und cm, dazu das Blattgewicht aus Grammatur und Anzahl.',
    h1: 'Papierformat Rechner – DIN A Maße & Briefgewicht berechnen',
    shortDescription: 'Berechnet DIN A0 bis A8 Abmessungen in mm und Blattgewicht.',
    searchKeywords: ["papierformat din rechner din a4 maße mm cm","din a3 din a5 masse tabelle","briefgewicht berechnen blattanzahl 80g m2","seitenverhaeltnis wurzel 2 din papier"],
    inputs: [
          {
                "id": "dinFormat",
                "label": "DIN-A Format",
                "type": "select",
                "defaultValue": "a4",
                "options": [
                      {
                            "value": "a0",
                            "label": "DIN A0 (841 × 1.189 mm – 1 m²)"
                      },
                      {
                            "value": "a1",
                            "label": "DIN A1 (594 × 841 mm)"
                      },
                      {
                            "value": "a2",
                            "label": "DIN A2 (420 × 594 mm)"
                      },
                      {
                            "value": "a3",
                            "label": "DIN A3 (297 × 420 mm)"
                      },
                      {
                            "value": "a4",
                            "label": "DIN A4 (210 × 297 mm – Standard)"
                      },
                      {
                            "value": "a5",
                            "label": "DIN A5 (148 × 210 mm – Notizbuch)"
                      },
                      {
                            "value": "a6",
                            "label": "DIN A6 (105 × 148 mm – Postkarte)"
                      },
                      {
                            "value": "a7",
                            "label": "DIN A7 (74 × 105 mm)"
                      }
                ]
          },
          {
                "id": "grammage",
                "label": "Papiergewicht (Grammatur)",
                "type": "number",
                "defaultValue": 80,
                "min": 40,
                "max": 600,
                "step": 10,
                "unit": "g/m²"
          },
          {
                "id": "sheetCount",
                "label": "Anzahl Blätter",
                "type": "number",
                "defaultValue": 1,
                "min": 1,
                "max": 5000,
                "step": 1,
                "unit": "Blatt"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const fmt = inputs.dinFormat;
      const gM2 = Number(inputs.grammage) || 80;
      const sheets = inputs.sheetCount !== undefined && inputs.sheetCount !== null && String(inputs.sheetCount).trim() !== '' ? Math.max(0, Number(inputs.sheetCount)) : 1;
      
      let wMm = 210;
      let hMm = 297;
      let fractionOfA0 = 16; // A4 ist 1/16 von A0
      
      if (fmt === 'a0') { wMm = 841; hMm = 1189; fractionOfA0 = 1; }
      else if (fmt === 'a1') { wMm = 594; hMm = 841; fractionOfA0 = 2; }
      else if (fmt === 'a2') { wMm = 420; hMm = 594; fractionOfA0 = 4; }
      else if (fmt === 'a3') { wMm = 297; hMm = 420; fractionOfA0 = 8; }
      else if (fmt === 'a4') { wMm = 210; hMm = 297; fractionOfA0 = 16; }
      else if (fmt === 'a5') { wMm = 148; hMm = 210; fractionOfA0 = 32; }
      else if (fmt === 'a6') { wMm = 105; hMm = 148; fractionOfA0 = 64; }
      else if (fmt === 'a7') { wMm = 74; hMm = 105; fractionOfA0 = 128; }
      
      const singleSheetWeightG = gM2 / fractionOfA0;
      const totalWeightG = singleSheetWeightG * sheets;
      
      return {
        primary: { id: 'dimensions', label: 'Abmessungen Breite × Höhe', value: wMm, formattedValue: wMm + ' × ' + hMm + ' mm (' + (wMm/10) + ' × ' + (hMm/10) + ' cm)', highlight: true },
        secondary: [
          { id: 'sheetWeight', label: 'Gewicht pro Einzelblatt', value: singleSheetWeightG, formattedValue: formatMeasure(singleSheetWeightG, 2) + ' g' },
          { id: 'totalWeight', label: 'Gesamtgewicht (' + sheets + ' Blätter)', value: totalWeightG, formattedValue: formatMeasure(totalWeightG, 1) + ' g (' + formatMeasure(totalWeightG / 1000, 3) + ' kg)' },
          { id: 'letterCheck', label: 'Porto-Richtwert Deutsche Post', value: 0, formattedValue: (totalWeightG + 5) <= 20 ? 'Standardbrief bis 20g' : (totalWeightG + 5) <= 50 ? 'Kompaktbrief bis 50g' : (totalWeightG + 5) <= 500 ? 'Großbrief bis 500g' : 'über 500 g: Maxibrief oder Päckchen' },
        ],
        summaryText: String(fmt || 'A4').toUpperCase() + ' misst genau ' + wMm + ' × ' + hMm + ' mm. ' + sheets + ' Blatt (' + gM2 + ' g/m²) wiegen ca. ' + formatMeasure(totalWeightG, 1) + ' Gramm.',
      };
    },
    formula: "Breite / Höhe = 1 : √2 ≈ 1 : 1,4142; Fläche A0 = genau 1 m²; A4 = 1/16 m²",
    formulaExplanation: "Das DIN-A-Format (nach Walter Porstmann, 1922) zeichnet sich dadurch aus, dass sich beim Halbieren der langen Seite wieder exakt dasselbe Seitenverhältnis von 1 zu Wurzel 2 ergibt.",
    workedExample: {
          "title": "Beispiel: 3 Blatt DIN A4 (80 g/m²) in einem Briefumschlag",
          "inputValues": [
                {
                      "label": "Format",
                      "value": "DIN A4"
                },
                {
                      "label": "Grammatur",
                      "value": "80 g/m²"
                },
                {
                      "label": "Blätter",
                      "value": "3 Blatt"
                }
          ],
          "steps": [
                "1 Blatt A4 = 80 g / 16 = 5,0 g",
                "3 Blätter = 15,0 g (+ 4 g Briefumschlag = 19,0 g)",
                "Passt unter die 20g-Grenze für einen Standardbrief"
          ],
          "result": "15 g Papiergewicht (Standardbrief portofrei)"
    },
    content: {
      intro: 'Die deutsche Norm DIN 476 (international ISO 216) definiert die Standard-Papierformate der Reihe A mit dem konstanten Seitenverhältnis 1 zu Wurzel aus 2 (1 : 1,414).',
      details: 'Das Ausgangsformat DIN A0 hat eine Fläche von exakt 1 Quadratmeter (841 × 1.189 mm). Durch mittiges Falten entsteht die jeweils nächstkleinere Größe mit exakt identischem Seitenverhältnis (DIN A4 = 210 × 297 mm).',
    },
    faqs: [
      { question: 'Wie viel wiegt ein DIN-A4-Blatt Normalpapier (80 g/m²)?', answer: 'Aus 1 m² (DIN A0) entstehen durch viermaliges Halbieren genau 16 DIN-A4-Blätter. Ein Blatt wiegt: 80 g / 16 = exakt 5,0 Gramm.' },
      { question: 'Welches Format passt in einen Standard-Briefumschlag DIN lang?', answer: 'Ein zweimal quer gefaltetes DIN-A4-Blatt (99 × 210 mm) passt in einen DIN-lang-Umschlag (110 × 220 mm).' },
    ],
    relatedSlugs: ['gewicht-masse-umrechner', 'flaeche-umrechner', 'laengen-umrechner'],
  },
  {
    id: "ringgroesse-umrechner",
    slug: "ringgroesse-umrechner",
    name: "Ringgröße Umrechner (EU-Umfang in mm, US, UK & Durchmesser)",
    shortName: "Ringgrößen Umrechner",
    category: "einheiten",
    subcategory: "Alltag & Kleidung",
    metaTitle: 'Ringgröße Umrechner – EU-Umfang in US, UK',
    metaDescription: 'Rechnen Sie Ringgrößen zuverlässig um: Deutsche Ringgröße, Innenumfang in Millimetern sowie Innendurchmesser im Vergleich zu US- und UK-Größen.',
    h1: 'Ringgröße Umrechner – Innenumfang & Durchmesser bestimmen',
    shortDescription: 'Konvertiert Ringgrößen zwischen EU-Umfang, Durchmesser, US und UK.',
    searchKeywords: ["ringgroesse umrechnen tabelle mm","ringgroesse 54 in durchmesser","us ringgroesse in deutsche ringgroesse","ring innenumfang messen"],
    inputs: [
          {
                "id": "euCircumferenceMm",
                "label": "EU Ringgröße / Innenumfang (mm)",
                "type": "number",
                "defaultValue": 54,
                "min": 40,
                "max": 76,
                "step": 1,
                "unit": "mm"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const circ = inputs.euCircumferenceMm !== undefined && inputs.euCircumferenceMm !== '' ? Number(inputs.euCircumferenceMm) : 54;
      
      if (circ <= 0 || isNaN(circ)) {
        return {
          primary: { id: 'diameter', label: 'Innendurchmesser des Rings', value: 0, formattedValue: 'Ungültig' },
          error: 'Bitte geben Sie einen Ringumfang größer als 0 mm ein.',
        };
      }
      const diameterMm = circ / Math.PI;
      
      // US Ringgröße: US = (Umfang in mm - 36.5) / 2.55 (Näherung)
      // Formel: d_inch = diameterMm / 25.4; US = (d_inch - 0.458) / 0.032
      const dInch = diameterMm / 25.4;
      const usSize = (dInch - 0.458) / 0.032;
      
      // UK Ringgröße (Buchstaben A bis Z):
      const ukCharCode = Math.round(65 + (usSize * 2) - 1);
      let ukLetter = 'M';
      if (ukCharCode >= 65 && ukCharCode <= 90) {
        ukLetter = String.fromCharCode(ukCharCode);
      } else if (ukCharCode > 90) {
        ukLetter = 'Z+' + (ukCharCode - 90);
      }
      
      return {
        primary: { id: 'diameter', label: 'Innendurchmesser des Rings', value: diameterMm, formattedValue: formatMeasure(diameterMm, 1) + ' mm', highlight: true },
        secondary: [
          { id: 'usSize', label: 'US Ringgröße', value: usSize, formattedValue: 'US ' + formatMeasure(usSize, 1) },
          { id: 'ukSize', label: 'UK Ringgröße (Buchstabe)', value: 0, formattedValue: 'UK ' + ukLetter },
          { id: 'euCirc', label: 'Deutscher Innenumfang', value: circ, formattedValue: circ + ' mm (Größe ' + circ + ')' },
        ],
        summaryText: 'Ringgröße ' + circ + ' entspricht einem Innendurchmesser von ' + formatMeasure(diameterMm, 1) + ' mm, einer US-Größe von ca. ' + formatMeasure(usSize, 1) + ' und der britischen Größe ' + ukLetter + '.',
      };
    },
    formula: "Innendurchmesser (mm) = EU-Ringgröße (mm) / π; US ≈ (Innendurchmesser in mm - 11,63) / 0,8128",
    formulaExplanation: "In Deutschland und den meisten europäischen Ländern entspricht die offizielle Ringgröße exakt dem inneren Ringumfang in Millimetern (Größe 54 = 54 mm Innenumfang).",
    workedExample: {
          "title": "Beispiel: Ringgröße 54 (häufige Damengröße)",
          "inputValues": [
                {
                      "label": "EU Größe",
                      "value": "54"
                }
          ],
          "steps": [
                "Innendurchmesser = 54 / π = 54 / 3,14159 ≈ 17,2 mm",
                "US-Größe ≈ 6,8 bis 7,0",
                "UK-Größe ≈ N"
          ],
          "result": "17,2 mm Durchmesser (US 7)"
    },
    content: {
      intro: 'Dieser Schmuckrechner konvertiert Ringmaße zwischen dem deutschen Innenumfang in Millimetern, dem Innendurchmesser sowie US- und UK-Ringgrößen.',
      details: 'Die deutsche Ringgröße entspricht exakt dem inneren Fingerumfang in Millimetern (Ringgröße 54 = 54 mm Innenumfang). Der Innendurchmesser beträgt d = Umfang / pi (bei Größe 54 entspricht das ca. 17,2 mm, bei Größe 70 genau 22,3 mm).',
    },
    faqs: [
      { question: 'Welche Ringgröße entspricht einem Fingerumfang von 70 mm?', answer: 'Ein Fingerinnenumfang von 70 mm entspricht genau der deutschen EU-Ringgröße 70. Nach der Berechnungsformel entspricht dies einem Innendurchmesser von 22,3 mm (70 mm / π), der US-Ringgröße US 13,1 (im Handel oft gerundet als US 13 geführt) sowie der britischen Ringgröße UK Z.' },
      { question: 'Zu welcher Tageszeit sollte man die Ringgröße am besten messen?', answer: 'Am späten Nachmittag oder Abend bei normaler Zimmertemperatur; morgens oder bei Kälte sind die Finger meist etwas dünner, bei Sommerhitze geschwollen.' },
      { question: 'Wie misst man die Ringgröße heimlich für einen Heiratsantrag?', answer: 'Nehmen Sie einen gut sitzenden Ring der Partnerin und messen Sie mit einem präzisen Messschieber den inneren Durchmesser auf den Zehntelmillimeter genau ab.' },
    ],
    relatedSlugs: ['kreis-umfang-rechner', 'laengen-umrechner', 'zoll-in-cm-rechner', 'schuhe-kleidergroessen-umrechner'],
  },
  {
    id: "dezibel-schalldruck-umrechner",
    slug: "dezibel-schalldruck-umrechner",
    name: "Dezibel- & Schalldruck-Rechner (dB, Lautstärke & Pascal Pa)",
    shortName: "Dezibel-Rechner",
    category: "einheiten",
    subcategory: "Physik & Mechanik",
    metaTitle: 'Dezibel Rechner – dB Schalldruckpegel, Pascal',
    metaDescription: 'Rechnen Sie einen Schallpegel in dB(A) in effektiven Schalldruck (Pascal) um und sehen Sie empfundene Lautstärke, Schallenergie und eine vergleichbare Lärmquelle.',
    h1: 'Dezibel Rechner – Schallpegel dB, Schalldruck & Lautstärke',
    shortDescription: 'Berechnet Schalldruckpegel in Dezibel und vergleicht Lärmquellen.',
    searchKeywords: ["dezibel rechner schallpegel db a","lautstaerkeverdopplung 3 db 10 db","schalldruck pascal in dezibel berechnen","laerm tabelle dezibel fluestern duese"],
    inputs: [
          {
                "id": "dbValue",
                "label": "Schallpegel in dB(A)",
                "type": "number",
                "defaultValue": 60,
                "min": 0,
                "max": 194,
                "step": 1,
                "unit": "dB"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const db = Number(inputs.dbValue) || 0;
      
      // Schalldruck p in Pascal (Pa):
      // L_p = 20 * log10(p / p0) mit p0 = 20 µPa = 2 * 10^-5 Pa (Hörschwelle)
      // => p = p0 * 10^(L_p / 20)
      const p0 = 0.00002;
      const soundPressurePa = p0 * Math.pow(10, db / 20);
      
      // Relative Schallenergie gegenüber 0 dB (Faktor 10^(db/10))
      const energyRatio = Math.pow(10, db / 10);
      // Subjektiv empfundene Lautstärke (Faustregel: +10 dB = doppelte Lautstärke)
      const perceivedLoudnessRatio = Math.pow(2, db / 10);
      
      let example = 'Ruhiges Zimmer';
      if (db <= 20) example = 'Blätterrauschen / Flüstern (sehr leise)';
      else if (db <= 40) example = 'Ruhige Wohnstraße nachts / Bibliothek';
      else if (db <= 60) example = 'Normale Unterhaltung / Zimmerlautstärke';
      else if (db <= 80) example = 'Lauter Straßenverkehr / Staubsauger';
      else if (db <= 90) example = 'Rasenmäher / Baustellenlärm (Gehörschutz empfohlen)';
      else if (db <= 110) example = 'Kettensäge / Diskothek / Club';
      else if (db <= 130) example = 'Düsenflugzeug in 100m Entfernung (Schmerzgrenze ca. 120-130 dB)';
      else example = 'Extrem gesundheitsgefährdend (akutes Knalltrauma)';
      
      return {
        primary: { id: 'pressure', label: 'Effektiver Schalldruck', value: soundPressurePa, formattedValue: formatMeasure(soundPressurePa, 4) + ' Pa (N/m²)', highlight: true },
        secondary: [
          { id: 'perceived', label: 'Empfundene Lautstärke (vgl. zu 0 dB)', value: perceivedLoudnessRatio, formattedValue: formatMeasure(perceivedLoudnessRatio, 0) + '-fach lauter' },
          { id: 'energy', label: 'Physikalische Schallenergie', value: energyRatio, formattedValue: formatMeasure(energyRatio, 0) + '-fache Energie' },
          { id: 'context', label: 'Vergleichbare Lärmquelle', value: 0, formattedValue: example },
        ],
        summaryText: db + ' dB(A) erzeugen einen Schalldruck von ' + formatMeasure(soundPressurePa, 4) + ' Pascal. Das entspricht etwa: ' + example + '.',
      };
    },
    formula: "L_p = 20 × log₁₀(p / p₀); p₀ = 20 µPa (Hörschwelle); +3 dB = doppelte Schallenergie; +10 dB = doppelte empfundene Lautstärke",
    formulaExplanation: "Da das menschliche Gehör Schallintensitäten von 1 bis 1.000.000.000.000 verarbeiten kann, wird die Lautstärke auf einer logarithmischen Dezibel-Skala gemessen.",
    workedExample: {
          "title": "Beispiel: Zwei identische 60-dB-Schallquellen gleichzeitig",
          "inputValues": [
                {
                      "label": "Pegel",
                      "value": "60 dB"
                }
          ],
          "steps": [
                "Verdopplung der Schallenergie = +3 dB",
                "Gesamtpegel = 60 + 3 = 63 dB(A)"
          ],
          "result": "63 dB (nicht 120 dB!)"
    },
    content: {
      intro: 'Das Dezibel (dB) ist eine logarithmische Maßeinheit für den Schalldruckpegel bezogen auf die menschliche Hörschwelle (20 Mikropascal bei 1.000 Hz).',
      details: 'Schalldruckpegel L_p = 20 · log10(p / p0). Eine Pegelerhöhung um +6 dB verdoppelt den physikalischen Schalldruck; eine Erhöhung um +10 dB wird vom menschlichen Gehör subjektiv als Verdopplung der Lautstärke empfunden.',
    },
    faqs: [
      { question: 'Ab welcher Lautstärke drohen dauerhafte Gehörschäden?', answer: 'Dauerlärm ab 85 dB(A) am Arbeitsplatz erfordert gesetzlichen Gehörschutz; ab 120 dB(A) (z. B. Flugzeugstart, Clubbox) liegt die Schmerzschwelle und es können akute Knalltraumata entstehen.' },
      { question: 'Was ergibt die Summe von zwei identischen 60-dB-Schallquellen?', answer: 'Wegen der logarithmischen Addition verdoppelt sich die Schallleistung: 60 dB + 60 dB = exakt 63 dB (nicht 120 dB!).' },
    ],
    relatedSlugs: ['druck-umrechner', 'leistung-umrechner', 'energie-arbeit-umrechner'],
  },
  {
    id: "hefe-umrechner",
    slug: "hefe-umrechner",
    name: "Hefe-Rechner (Frische Hefe in Trockenhefe & Mehlmenge umrechnen)",
    shortName: "Hefe-Rechner",
    category: "kochen-backen",
    subcategory: "Backzutaten",
    metaTitle: 'Hefe Rechner – Frische Hefe in Trockenhefe umrechnen',
    metaDescription: 'Rechnen Sie frische Hefe in Trockenhefe und umgekehrt um: Faustformel 1 Würfel frische Hefe (42 g) = 2 Beutel Trockenhefe (14 g) für 1 kg Mehl.',
    h1: 'Hefe Rechner – Frische Hefe in Trockenhefe & Mehlmenge',
    shortDescription: 'Konvertiert frische Hefe in Trockenhefe und berechnet die Hefe nach Mehlmenge.',
    searchKeywords: ["hefe umrechner frisch in trockenhefe","1 wuerfel hefe wieviel trockenhefe 42g","trockenhefe in frische hefe umrechnen","hefemenge pro 500g mehl pizza brot"],
    inputs: [
          {
                "id": "inputValue", unitFromField: { field: 'inputUnit', units: {"cube": "Würfel", "freshG": "g frische Hefe", "dryBags": "Päckchen", "dryG": "g Trockenhefe"} },
                "label": "Menge Hefe",
                "type": "number",
                "defaultValue": 1,
                "min": 0.1,
                "max": 500,
                "step": 0.5,
                "unit": "Einheit"
          },
          {
                "id": "inputUnit",
                "label": "Ausgangs-Einheit",
                "type": "select",
                "defaultValue": "cube",
                "options": [
                      {
                            "value": "cube",
                            "label": "Würfel frische Hefe (1 Würfel = 42 g)"
                      },
                      {
                            "value": "freshG",
                            "label": "Gramm frische Hefe (g)"
                      },
                      {
                            "value": "dryBags",
                            "label": "Päckchen Trockenhefe (1 Pck. = 7 g)"
                      },
                      {
                            "value": "dryG",
                            "label": "Gramm Trockenhefe (g)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const val = Number(inputs.inputValue) || 0;
      const unit = inputs.inputUnit;
      
      // Basis: Gramm frische Hefe
      let freshG = val * 42;
      if (unit === 'freshG') freshG = val;
      else if (unit === 'dryBags') freshG = val * 21; // 1 Pck. (7g) entspricht 21g frischer Hefe
      else if (unit === 'dryG') freshG = val * 3; // Verhältnis 3:1
      
      const cubes = freshG / 42;
      const dryG = freshG / 3;
      const dryBags = dryG / 7;
      // Standard: 1 Würfel (42g) reicht für 1.000g Mehl bei Standardteigen
      const flourG = freshG * (1000 / 42);
      
      return {
        primary: { id: 'dryBags', label: 'Trockenhefe (Päckchen à 7 g)', value: dryBags, formattedValue: formatMeasure(dryBags, 1) + ' Päckchen (' + formatMeasure(dryG, 1) + ' g)', highlight: true },
        secondary: [
          { id: 'freshG', label: 'Frische Hefe (Gramm)', value: freshG, formattedValue: formatMeasure(freshG, 1) + ' g' },
          { id: 'cubes', label: 'Frische Hefe (Würfel à 42 g)', value: cubes, formattedValue: formatMeasure(cubes, 2) + ' Würfel' },
          { id: 'flour', label: 'Standard-Mehlmenge (Faustformel)', value: flourG, formattedValue: 'ca. ' + formatMeasure(flourG, 0) + ' g Mehl' },
        ],
        summaryText: formatMeasure(val, 2) + ' ' + (unit === 'cube' ? 'Würfel Hefe' : unit === 'freshG' ? 'g frische Hefe' : unit === 'dryBags' ? 'Päckchen Trockenhefe' : 'g Trockenhefe') + ' entsprechen ' + formatMeasure(freshG, 0) + ' g frischer Hefe bzw. ' + formatMeasure(dryG, 1) + ' g Trockenhefe (' + formatMeasure(dryBags, 1) + ' Päckchen).',
      };
    },
    formula: "Verhältnis: 1 g Trockenhefe = 3 g frische Hefe; 1 Würfel frisch (42 g) = 2 Päckchen trocken (14 g)",
    formulaExplanation: "Da Trockenhefe das entzogene Wasser fehlt, ist ihre Triebkraft dreimal so konzentriert wie die von frischer Blockhefe.",
    workedExample: {
          "title": "Beispiel: Rezept verlangt 1/2 Würfel frische Hefe",
          "inputValues": [
                {
                      "label": "Menge",
                      "value": "0,5 Würfel (21 g)"
                }
          ],
          "steps": [
                "Trockenhefe = 21 g / 3 = 7 g",
                "Entspricht genau 1 Päckchen Trockenhefe"
          ],
          "result": "1 Päckchen Trockenhefe (7 g)"
    },
    content: {
      intro: 'Dieser Hefe-Konverter rechnet zwischen frischer Hefe (Hefewürfel), Gramm frischer Hefe, Päckchen Trockenhefe und Gramm Trockenhefe um und nennt die Mehlmenge, für die diese Hefemenge nach der Faustregel reicht.',
      details: 'Verhältnis: 1 Würfel Frischhefe (42 Gramm) entspricht exakt 2 Päckchen Trockenhefe (je 7 Gramm). 1 Päckchen Trockenhefe reicht für 500 g Weizenmehl.',
    },
    faqs: [
      { question: 'Kann man Hefe durch längere Gehzeit drastisch reduzieren?', answer: 'Ja, bei langer kalter Teigführung über Nacht im Kühlschrank (18 bis 24 Stunden) reichen oft 1 bis 2 Gramm Frischhefe auf 500 g Mehl für bekömmliche, aromatische Teige.' },
      { question: 'Wie testet man, ob alte Frischhefe noch Triebkraft besitzt?', answer: 'Lösen Sie die Hefe in etwas lauwarmem Wasser mit einer Prise Zucker auf: Bilden sich nach 10 Minuten deutliche Schaumbläschen, ist die Hefe vital und backfähig.' },
    ],
    relatedSlugs: ['pizza-teig-rechner', 'brot-backen-baeckermass-rechner', 'sauerteig-anstellgut-rechner'],
  },
  {
    id: "essloeffel-teeloeffel-gramm-rechner",
    slug: "essloeffel-teeloeffel-gramm-rechner",
    name: "Küchenmaße-Rechner: Esslöffel, Teelöffel, Gramm und Milliliter",
    shortName: "EL, TL, Gramm & ml",
    category: "kochen-backen",
    subcategory: "Küchenmaße",
    metaTitle: 'Esslöffel in Gramm Rechner – EL, TL & Gramm in ml',
    metaDescription: 'Esslöffel und Teelöffel kostenlos in Gramm umrechnen, dazu Gramm in ml und ml in Gramm für Mehl, Zucker, Milch, Öl oder Honig – je nach Zutat.',
    h1: 'Esslöffel in Gramm und Gramm in ml umrechnen – Küchenmaße nach Zutat',
    shortDescription: 'Rechnet gestrichene und gehäufte Esslöffel und Teelöffel in Gramm um. Außerdem wandelt er Gramm in Milliliter und Milliliter in Gramm um – mit der Dichte der jeweiligen Zutat.',
    searchKeywords: [
      "esslöffel in gramm",
      "teelöffel in gramm",
      "1 el mehl wieviel gramm",
      "1 tl salz gramm",
      "el tl tabelle",
      "gramm in ml",
      "gramm in ml umrechnen",
      "ml in gramm",
      "100 g mehl in ml",
      "zucker gramm in ml",
      "milch ml in gramm",
    ],
    inputs: [
      {
        id: "mode",
        label: "Was möchten Sie umrechnen?",
        type: "select",
        defaultValue: "spoons",
        options: [
          { value: "spoons", label: "Esslöffel / Teelöffel in Gramm" },
          { value: "gramsToMl", label: "Gramm in Milliliter (g → ml)" },
          { value: "mlToGrams", label: "Milliliter in Gramm (ml → g)" },
        ],
      },
      { id: "spoonsCount", label: "Anzahl Löffel", type: "number", defaultValue: 3, min: 0, max: 100, step: 0.5, unit: "Löffel", dependsOn: { field: "mode", value: "spoons" } },
      {
        id: "spoonType",
        label: "Löffelart",
        type: "select",
        defaultValue: "elHeaped",
        options: [
          { value: "elLevel", label: "Esslöffel gestrichen (≈ 15 ml)" },
          { value: "elHeaped", label: "Esslöffel gehäuft" },
          { value: "tlLevel", label: "Teelöffel gestrichen (≈ 5 ml)" },
          { value: "tlHeaped", label: "Teelöffel gehäuft" },
        ],
        dependsOn: { field: "mode", value: "spoons" },
      },
      {
        id: "ingredient",
        label: "Zutat",
        type: "select",
        defaultValue: "sugar",
        options: [
          { value: "sugar", label: "Zucker" },
          { value: "flour", label: "Weizenmehl" },
          { value: "salt", label: "Salz" },
          { value: "oil", label: "Speiseöl / Olivenöl" },
          { value: "butter", label: "Butter (weich)" },
          { value: "honey", label: "Honig" },
          { value: "bakingPowder", label: "Backpulver / Natron" },
          { value: "cocoa", label: "Kakaopulver" },
        ],
        dependsOn: { field: "mode", value: "spoons" },
      },
      { id: "amountGrams", label: "Gewicht in Gramm", type: "number", defaultValue: 200, min: 0, max: 100000, step: 5, unit: "g", dependsOn: { field: "mode", value: "gramsToMl" } },
      { id: "amountMl", label: "Volumen in Millilitern", type: "number", defaultValue: 250, min: 0, max: 100000, step: 5, unit: "ml", dependsOn: { field: "mode", value: "mlToGrams" } },
      {
        id: "densityIngredient",
        label: "Zutat",
        type: "select",
        defaultValue: "flour",
        options: [
          { value: "flour", label: "Weizenmehl (0,53 g/ml)" },
          { value: "sugar", label: "Zucker (0,85 g/ml)" },
          { value: "icingSugar", label: "Puderzucker (0,55 g/ml)" },
          { value: "water", label: "Wasser (1,00 g/ml)" },
          { value: "milk", label: "Milch (1,03 g/ml)" },
          { value: "oil", label: "Speiseöl / Olivenöl (0,92 g/ml)" },
          { value: "butter", label: "Butter, geschmolzen (0,91 g/ml)" },
          { value: "honey", label: "Honig / Sirup (1,42 g/ml)" },
          { value: "rice", label: "Reis, ungekocht (0,85 g/ml)" },
          { value: "oats", label: "Haferflocken (0,45 g/ml)" },
        ],
        dependsOn: { field: "mode", value: ["gramsToMl", "mlToGrams"] },
      },
    ],
    calculate: calculateKitchenMeasures,
    formula: "Löffel: Gewicht = Anzahl × Gramm pro Löffel | Gramm in ml: ml = g ÷ Dichte | ml in Gramm: g = ml × Dichte",
    formulaExplanation: "Ein gestrichener Esslöffel fasst etwa 15 ml, ein Teelöffel etwa 5 ml. Wie viel das wiegt, hängt von der Zutat ab. Für Gramm und Milliliter rechnet der Rechner mit der Dichte in g/ml: Wasser hat 1,0 g/ml, Mehl nur etwa 0,53 g/ml, Honig 1,42 g/ml.",
    workedExample: {
      title: "Beispiel: 3 gehäufte Esslöffel Mehl",
      inputValues: [{ label: "Menge", value: "3 EL gehäuft" }, { label: "Zutat", value: "Weizenmehl" }],
      steps: ["1 gehäufter EL Mehl ≈ 15 g", "3 × 15 g = 45 g"],
      result: "45 g Mehl",
      inputs: { mode: "spoons", spoonsCount: 3, spoonType: "elHeaped", ingredient: "flour" },
    },
    workedExamples: [
      {
        title: "Beispiel 1: 3 gehäufte Esslöffel Mehl",
        inputValues: [{ label: "Menge", value: "3 EL gehäuft" }, { label: "Zutat", value: "Weizenmehl" }],
        steps: ["1 gehäufter EL Mehl ≈ 15 g", "3 × 15 g = 45 g"],
        result: "45 g Mehl",
        inputs: { mode: "spoons", spoonsCount: 3, spoonType: "elHeaped", ingredient: "flour" },
      },
      {
        title: "Beispiel 2: 2 gestrichene Teelöffel Salz",
        inputValues: [{ label: "Menge", value: "2 TL gestrichen" }, { label: "Zutat", value: "Salz" }],
        steps: ["1 gestrichener TL Salz ≈ 6 g", "2 × 6 g = 12 g"],
        result: "12 g Salz",
        inputs: { mode: "spoons", spoonsCount: 2, spoonType: "tlLevel", ingredient: "salt" },
      },
      {
        title: "Beispiel 3: 200 g Mehl in Milliliter",
        inputValues: [{ label: "Gewicht", value: "200 g" }, { label: "Zutat", value: "Weizenmehl (0,53 g/ml)" }],
        steps: ["ml = g ÷ Dichte", "200 g ÷ 0,53 g/ml = 377,4 ml"],
        result: "ca. 377 ml Mehl im Messbecher",
        inputs: { mode: "gramsToMl", amountGrams: 200, densityIngredient: "flour" },
      },
      {
        title: "Beispiel 4: 250 ml Milch in Gramm",
        inputValues: [{ label: "Volumen", value: "250 ml" }, { label: "Zutat", value: "Milch (1,03 g/ml)" }],
        steps: ["g = ml × Dichte", "250 ml × 1,03 g/ml = 257,5 g"],
        result: "257,5 g Milch",
        inputs: { mode: "mlToGrams", amountMl: 250, densityIngredient: "milk" },
      },
    ],
    content: {
      intro: 'Mit diesem Rechner rechnen Sie Küchenmaße kostenlos um: Esslöffel und Teelöffel in Gramm, Gramm in Milliliter und Milliliter in Gramm. Wählen Sie oben, was Sie umrechnen möchten, und die Zutat. Der Rechner berücksichtigt, dass ein Löffel Mehl leichter ist als ein Löffel Salz und 100 ml Honig schwerer als 100 ml Wasser.',
      sections: [
        {
          title: 'Wie viel Gramm passen in einen Esslöffel und Teelöffel?',
          content: `Ein gestrichener Esslöffel fasst etwa 15 ml, ein gestrichener Teelöffel etwa 5 ml – 3 TL ergeben also 1 EL. Das Gewicht hängt von der Zutat ab:\n\n${buildSpoonWeightTable()}\n\nDie Werte sind Richtwerte für haushaltsübliche Löffel. Gehäufte Löffel schwanken stärker, weil jeder unterschiedlich viel auflädt. Bei Öl macht „gehäuft“ keinen Unterschied.`,
        },
        {
          title: 'Gramm in Milliliter: Warum die Zutat entscheidet',
          content: `Gramm messen das Gewicht, Milliliter das Volumen. Umrechnen lässt sich das nur über die Dichte: ml = g ÷ Dichte und g = ml × Dichte. Nur bei Wasser sind 100 g genau 100 ml. Mehl ist locker und braucht für 100 g fast doppelt so viel Platz.\n\n${buildDensityTable()}\n\nBei Pulvern wie Mehl, Zucker oder Haferflocken hängt das Volumen davon ab, wie fest die Zutat im Messbecher liegt. Für Rezepte, die genau sein müssen, ist eine Küchenwaage verlässlicher als der Messbecher.`,
        },
        {
          title: 'US-Cups und weitere Küchenrechner',
          content: 'Amerikanische Rezepte messen in Cups. Dafür gibt es den eigenen [Cups-in-Gramm-Rechner](/rechner/cups-in-gramm-rechner/) mit den üblichen Cup-Größen. Wenn Sie ein Rezept für mehr oder weniger Personen anpassen möchten, hilft der [Portionsrechner](/rechner/portionsrechner/). Frische Hefe und Trockenhefe rechnen Sie mit dem [Hefe-Umrechner](/rechner/hefe-umrechner/) um.',
        },
      ],
      details: '1 EL ≈ 15 ml, 1 TL ≈ 5 ml. Gramm in Milliliter: ml = g ÷ Dichte. Milliliter in Gramm: g = ml × Dichte. Beispiel: 100 g Mehl ÷ 0,53 g/ml ≈ 189 ml.',
    },
    faqs: [
      { question: 'Wie viel Gramm sind 1 Esslöffel Zucker?', answer: 'Ein gestrichener Esslöffel Zucker wiegt etwa 15 g, ein gehäufter etwa 20 g. Ein gestrichener Teelöffel Zucker wiegt etwa 5 g.' },
      { question: 'Wie viel Gramm hat ein Teelöffel Salz?', answer: 'Ein gestrichener Teelöffel Salz wiegt etwa 6 g, ein gehäufter etwa 9 g. Ein gestrichener Esslöffel Salz bringt rund 18 g auf die Waage.' },
      { question: 'Wie viel ml sind 100 g Mehl?', answer: 'Etwa 189 ml. Mehl hat eine Dichte von rund 0,53 g/ml, also gilt 100 g ÷ 0,53 g/ml ≈ 188,7 ml. Je nachdem, wie locker das Mehl im Messbecher liegt, kann der Wert schwanken.' },
      { question: 'Wie viel wiegen 250 ml Milch?', answer: 'Etwa 257,5 g. Milch ist mit rund 1,03 g/ml etwas schwerer als Wasser. 1 Liter Milch wiegt daher etwa 1.030 g.' },
      { question: 'Wie viel ml hat ein Esslöffel?', answer: 'Ein gestrichener Esslöffel fasst etwa 15 ml, ein Teelöffel etwa 5 ml. Drei Teelöffel ergeben also einen Esslöffel. Haushaltslöffel können davon etwas abweichen.' },
    ],
    relatedSlugs: ['cups-in-gramm-rechner', 'portionsrechner', 'hefe-umrechner', 'gewicht-masse-umrechner'],
  },
  {
    id: "cups-in-gramm-rechner",
    slug: "cups-in-gramm-rechner",
    name: "US-Cups-in-Gramm-Rechner (Amerikanische Cup-Maße in Gramm)",
    shortName: "Cups in Gramm",
    category: "kochen-backen",
    subcategory: "Küchenmaße",
    metaTitle: 'Cups in Gramm Rechner – US Cups in Gramm umrechnen',
    metaDescription: 'Rechnen Sie amerikanische Rezepte um: US Cups in Gramm für Milch (244g), Mehl (125g), Kristallzucker (200g), Butter (227g) und Öl.',
    h1: 'Cups in Gramm Rechner – Amerikanische Cups in Gramm wiegen',
    shortDescription: 'Wandelt US Cups in Gramm nach Zutat und Cup-Konvention für Rezepte um.',
    searchKeywords: ["cups in gramm rechner us cups mehl zucker", "1 cup milch in gramm", "1 cup mehl in gramm wieviel", "1 cup butter in gramm 227g", "amerikanischer cup umrechner backen"],
    inputs: [
      {
        id: "cupsAmount",
        label: "Anzahl Cups",
        type: "number",
        defaultValue: 1,
        min: 0,
        max: 50,
        step: 0.125,
        unit: "Cups"
      },
      {
        id: "cupType",
        label: "Cup-Konvention",
        type: "select",
        defaultValue: "usCustomary",
        options: [
          { value: "usCustomary", label: "US Customary Cup (ca. 236,6 ml – Standard in US-Rezepten)" },
          { value: "usLegal", label: "US Legal Cup (240,0 ml – US-Nährwertangaben FDA)" },
          { value: "metric", label: "Metrischer Cup (250,0 ml – z. B. Australien, Neuseeland)" }
        ]
      },
      {
        id: "ingredient",
        label: "Zutat",
        type: "select",
        defaultValue: "milk",
        options: [
          { value: "milk", label: "Vollmilch (Dichte ca. 1,03 g/ml)" },
          { value: "water", label: "Wasser (Dichte ca. 1,00 g/ml)" },
          { value: "oil", label: "Pflanzenöl / Speiseöl (Dichte ca. 0,92 g/ml)" },
          { value: "flour", label: "Weizenmehl All-Purpose (ca. 125 g je US-Cup)" },
          { value: "sugarWhite", label: "Weißer Kristallzucker (ca. 200 g je US-Cup)" },
          { value: "sugarBrown", label: "Brauner Zucker / Packed (ca. 220 g je US-Cup)" },
          { value: "sugarPowder", label: "Puderzucker / Confectioners (ca. 120 g je US-Cup)" },
          { value: "butter", label: "Butter (ca. 227 g je US-Cup = 2 Sticks)" },
          { value: "oats", label: "Haferflocken (ca. 90 g je US-Cup)" },
          { value: "chocolateChips", label: "Schokodrops / Chocolate Chips (ca. 175 g je US-Cup)" }
        ]
      }
    ],
    calculate: (inputs: Record<string, any>) => {
      if (inputs.cupsAmount === undefined || inputs.cupsAmount === null || String(inputs.cupsAmount).trim() === '') {
        return {
          primary: { id: 'grams', label: 'Gewicht in Gramm (g)', value: 0, formattedValue: '-' },
          error: 'Bitte geben Sie eine Cup-Menge ein.',
        };
      }

      const cups = parseFloat(inputs.cupsAmount);
      if (isNaN(cups)) {
        return {
          primary: { id: 'grams', label: 'Gewicht in Gramm (g)', value: 0, formattedValue: '-' },
          error: 'Bitte geben Sie eine gültige Zahl als Cup-Menge ein.',
        };
      }

      if (cups < 0) {
        return {
          primary: { id: 'grams', label: 'Gewicht in Gramm (g)', value: 0, formattedValue: '-' },
          error: 'Die Cup-Menge darf nicht negativ sein.',
        };
      }

      const cupType = inputs.cupType || 'usCustomary';
      let mlPerCup = 236.588; // US customary cup
      let conventionName = 'US Customary Cup (236,6 ml)';
      if (cupType === 'usLegal') {
        mlPerCup = 240.0;
        conventionName = 'US Legal Cup (240 ml)';
      } else if (cupType === 'metric') {
        mlPerCup = 250.0;
        conventionName = 'Metrischer Cup (250 ml)';
      }

      const ing = inputs.ingredient || 'milk';
      const INGREDIENT_DATA: Record<string, { name: string; densityGPerMl?: number; baseCustomaryG?: number }> = {
        milk: { name: 'Vollmilch', densityGPerMl: 1.03 },
        water: { name: 'Wasser', densityGPerMl: 1.00 },
        oil: { name: 'Pflanzenöl', densityGPerMl: 0.92 },
        flour: { name: 'Weizenmehl (All-Purpose)', baseCustomaryG: 125 },
        sugarWhite: { name: 'Weißer Kristallzucker', baseCustomaryG: 200 },
        sugarBrown: { name: 'Brauner Zucker (gepackt)', baseCustomaryG: 220 },
        sugarPowder: { name: 'Puderzucker', baseCustomaryG: 120 },
        butter: { name: 'Butter', baseCustomaryG: 227 },
        oats: { name: 'Haferflocken', baseCustomaryG: 90 },
        chocolateChips: { name: 'Schokodrops', baseCustomaryG: 175 },
        liquids: { name: 'Flüssigkeit (Milch/Wasser)', densityGPerMl: 1.015 },
      };

      const data = INGREDIENT_DATA[ing] || { name: 'Zutat', baseCustomaryG: 125 };
      let gPerCup = 125;
      if (data.densityGPerMl !== undefined) {
        gPerCup = mlPerCup * data.densityGPerMl;
      } else if (data.baseCustomaryG !== undefined) {
        gPerCup = data.baseCustomaryG * (mlPerCup / 236.588);
      }

      const totalGrams = cups * gPerCup;
      const totalMl = cups * mlPerCup;

      if (cups === 0) {
        return {
          primary: { id: 'grams', label: 'Gewicht in Gramm (g)', value: 0, formattedValue: '0 g', highlight: true },
          secondary: [
            { id: 'volumeMl', label: 'Volumen (ml)', value: 0, formattedValue: '0 ml' },
            { id: 'perCup', label: 'Gewicht je Cup', value: Math.round(gPerCup), formattedValue: `ca. ${Math.round(gPerCup)} g / Cup` },
          ],
          summaryText: `0 Cups entsprechen 0 Gramm (Volumen 0 ml).`,
        };
      }

      return {
        primary: {
          id: 'grams',
          label: 'Gewicht in Gramm (g)',
          value: totalGrams,
          formattedValue: formatMeasure(totalGrams, 1) + ' g',
          highlight: true,
        },
        secondary: [
          {
            id: 'volumeMl',
            label: 'Volumen (ml)',
            value: totalMl,
            formattedValue: formatMeasure(totalMl, 1) + ' ml',
          },
          {
            id: 'perCup',
            label: 'Gewicht je Cup',
            value: Math.round(gPerCup * 10) / 10,
            formattedValue: `ca. ${formatMeasure(gPerCup, 1)} g / Cup`,
          },
        ],
        summaryText: `${formatMeasure(cups, 2)} Cup(s) ${data.name} (${conventionName}) entsprechen ungefähr ${formatMeasure(totalGrams, 1)} Gramm (Volumen ca. ${formatMeasure(totalMl, 0)} ml). Annahme: Richtwert für die Küchenpraxis.`,
      };
    },
    formula: "Gewicht (g) = Cups × Volumen je Cup (ml) × Dichte (g/ml); 1 US Customary Cup = ca. 236,6 ml",
    formulaExplanation: "Ein Cup ist ein reines Volumenmaß (beim US customary cup rund 236,6 ml). Das resultierende Gewicht in Gramm hängt von der Dichte der jeweiligen Zutat ab. Für Vollmilch wird praxisnah eine Dichte von ca. 1,03 g/ml angenommen (1 US-Cup entspricht somit rund 244 g).",
    workedExample: {
      title: "Beispiel: 1½ Cups Milch nach amerikanischem Rezept umrechnen",
      inputValues: [
        { label: "Menge", value: "1,5 Cups" },
        { label: "Konvention", value: "US Customary Cup (236,6 ml)" },
        { label: "Zutat", value: "Vollmilch (ca. 1,03 g/ml)" }
      ],
      steps: [
        "Volumen ermitteln: 1,5 Cups × 236,588 ml = 354,88 ml ≈ 355 ml",
        "Gewicht berechnen: 354,88 ml × 1,03 g/ml = 365,53 g ≈ 366 g"
      ],
      result: "1,5 Cups Milch entsprechen ungefähr 355 ml bzw. rund 366 Gramm."
    },
    content: {
      intro: 'Dieser US-Backrechner übersetzt amerikanische Cup-Volumenmaße in Gramm für Milch, Wasser, Speiseöl, Mehl, Zucker und Butter. Eine ausführliche Umrechnungstabelle für verschiedene Milchmengen und Hinweise zu US-Customary- und 250-ml-Cups finden Sie in unserem Ratgeber [1 Cup Milch in Gramm: Umrechnung und Tabelle](/ratgeber/1-cup-milch-in-gramm/).',
      details: '1 US Customary Cup = ca. 236,6 ml (8 fl oz); 1 US Legal Cup = 240 ml; 1 Metrischer Cup = 250 ml. Bei Vollmilch (Dichte ca. 1,03 g/ml) wiegt 1 US-Cup rund 244 g, während 1 metrischer Cup etwa 258 g wiegt. Trockene Zutaten wie Mehl (ca. 120–125 g) oder Zucker (ca. 200 g) haben deutlich abweichende Schüttgewichte.',
    },
    faqs: [
      { question: 'Wie viel Gramm wiegt 1 Cup Milch?', answer: '1 US Customary Cup (ca. 236,6 ml) Vollmilch wiegt bei einer angenommenen Dichte von 1,03 g/ml rund 244 Gramm. Bei einem metrischen Cup (250 ml) sind es etwa 258 Gramm.' },
      { question: 'Warum scheitern US-Rezepte oft, wenn man Cups mit dem Messbecher abmisst?', answer: 'Weil Mehl im Cup "gescoopt" (geschaufelt) bis zu 150 g wiegen kann, gelöffelt und abgestrichen aber nur ca. 120 bis 125 g (Abweichung bis zu 25 % Trockenmasse).' },
      { question: 'Was wiegt 1 Stick Butter in US-Rezepten?', answer: '1 Stick Butter entspricht exakt 1/2 US-Cup bzw. 8 US-Esslöffeln und wiegt genau 113,4 Gramm (1 ganzer Cup Butter = 2 Sticks = ca. 227 g).' },
    ],
    relatedSlugs: ['gramm-in-ml-rechner', 'essloeffel-teeloeffel-gramm-rechner', 'portionsrechner', 'backzeit-temperatur-umluft-oberhitze-rechner'],
  },
  {
    id: "zucker-ersatz-rechner",
    slug: "zucker-ersatz-rechner",
    name: "Zucker in Erythrit umrechnen (Rechner & Tabelle)",
    shortName: "Zucker in Erythrit",
    category: "kochen-backen",
    subcategory: "Ernährung & Diät",
    metaTitle: 'Zucker in Erythrit umrechnen: Verhältnis & Tabelle',
    metaDescription: 'Zucker und Erythrit in beide Richtungen umrechnen. Mit Verhältnis (ca. 70 % Süßkraft), Tabelle für häufige Mengen und Alternativen wie Xylit, Honig oder Stevia.',
    h1: 'Zucker und Erythrit umrechnen',
    shortDescription: 'Wählen Sie die Richtung: Zucker → Erythrit (oder Xylit, Honig, Agavendicksaft, Stevia) oder Erythrit → Zucker, und geben Sie die Menge in Gramm ein. Grundlage ist eine angenommene Süßkraft von 70 %: Erythrit = Zucker ÷ 0,7, Zucker = Erythrit × 0,7. Die Umrechnung gleicht die Süße aus, nicht das Backverhalten.',
    searchKeywords: [
      "zucker in erythrit umrechnen",
      "zuckerersatz rechner",
      "erythrit tabelle",
      "erythrit statt zucker",
      "wie viel erythrit ersetzt 100g zucker",
      "zucker durch erythrit ersetzen",
      "xylit zucker umrechnen",
      "erythrit zucker verhältnis",
      "erythrit in zucker umrechnen",
      "100 g erythrit wieviel zucker",
    ],
    inputs: [
      {
        id: "direction",
        label: "Berechnungsrichtung",
        type: "select",
        defaultValue: "sugar_to_sub",
        options: [
          { value: "sugar_to_sub", label: "Zucker durch eine Alternative ersetzen (Zucker → Alternative)" },
          { value: "erythrit_to_sugar", label: "Erythrit in Zucker-Süßkraft umrechnen (Erythrit → Zucker)" },
        ],
      },
      {
        id: "sugarGrams",
        label: "Zuckermenge im Rezept in Gramm",
        type: "number",
        defaultValue: 100,
        min: 0,
        max: 5000,
        step: 10,
        unit: "g Zucker",
        dependsOn: { field: "direction", value: "sugar_to_sub" },
      },
      {
        id: "substitute",
        label: "Gewünschte Zuckeralternative",
        type: "select",
        defaultValue: "erythrit",
        options: [
          {
            value: "erythrit",
            label: "Reines Erythrit (ca. 70 % Süßkraft, 0 kcal)",
          },
          {
            value: "xylit",
            label: "Xylit / Birkenzucker (ca. 100 % Süßkraft – 1:1)",
          },
          {
            value: "honey",
            label: "Honig (ca. 120 % Süßkraft – ca. 83 g je 100 g Zucker)",
          },
          {
            value: "agave",
            label: "Agavendicksaft (ca. 125 % Süßkraft – ca. 80 g je 100 g Zucker)",
          },
          {
            value: "stevia",
            label: "Stevia-Streusüße „1:1“ (Mischprodukt, Rechner setzt 0 kcal an – Packung beachten)",
          },
        ],
        dependsOn: { field: "direction", value: "sugar_to_sub" },
      },
      {
        id: "erythritGrams",
        label: "Erythritmenge in Gramm",
        type: "number",
        defaultValue: 100,
        min: 0,
        max: 5000,
        step: 10,
        unit: "g Erythrit",
        dependsOn: { field: "direction", value: "erythrit_to_sugar" },
      },
    ],
    calculate: (inputs: Record<string, any>) => {
      const direction = inputs.direction || 'sugar_to_sub';

      if (direction === 'erythrit_to_sugar') {
        if (inputs.erythritGrams === '' || inputs.erythritGrams === null) {
          return {
            primary: { id: 'sugarEquivalent', label: 'Entsprechende Süßkraft in Zucker', value: 0, formattedValue: '-' },
            error: 'Bitte geben Sie die Erythritmenge in Gramm ein.',
          };
        }

        const rawEry = inputs.erythritGrams !== undefined
          ? inputs.erythritGrams
          : (inputs.sugarGrams !== undefined && inputs.sugarGrams !== '' ? inputs.sugarGrams : 100);
        const erythritG = typeof rawEry === 'number' ? rawEry : parseFloat(String(rawEry).replace(',', '.'));

        if (isNaN(erythritG)) {
          return {
            primary: { id: 'sugarEquivalent', label: 'Entsprechende Süßkraft in Zucker', value: 0, formattedValue: '-' },
            error: 'Bitte geben Sie eine gültige Zahl für die Erythritmenge ein.',
          };
        }
        if (erythritG < 0) {
          return {
            primary: { id: 'sugarEquivalent', label: 'Entsprechende Süßkraft in Zucker', value: 0, formattedValue: '-' },
            error: 'Die Erythritmenge darf nicht negativ sein.',
          };
        }

        // Modellannahme 70 %: Zucker-Süßkraft = Erythrit × 0,70 (Zero stays zero)
        const sugarEquivalent = erythritToSugarG(erythritG);

        return {
          primary: {
            id: 'sugarEquivalent',
            label: 'Entsprechende Süßkraft in Zucker',
            value: sugarEquivalent,
            formattedValue: `${formatMeasure(sugarEquivalent, 0)} g Zucker`,
            highlight: true,
          },
          secondary: [
            {
              id: 'erythritInput',
              label: 'Ausgangsmenge Erythrit',
              value: erythritG,
              formattedValue: `${formatMeasure(erythritG, 0)} g`,
            },
            {
              id: 'sweetnessFactor',
              label: 'Angenommene Süßkraft',
              value: 70,
              formattedValue: 'ca. 70 % von Haushaltszucker',
            },
            {
              id: 'caloricComparison',
              label: 'Rechnerischer Brennwert',
              value: 0,
              formattedValue: `${formatMeasure(erythritG, 0)} g Erythrit (0 kcal) vs. ca. ${formatMeasure(sugarEquivalent * 4, 0)} kcal bei Zucker`,
            },
          ],
          summaryText: `Bei einer angenommenen Süßkraft von 70 % entsprechen ${formatMeasure(erythritG, 0)} g reinem Erythrit rechnerisch etwa ${formatMeasure(sugarEquivalent, 0)} g Haushaltszucker. Die Umrechnung vergleicht die Süße – sie garantiert nicht identische Back- oder Volumeneigenschaften.`,
        };
      }

      // direction === 'sugar_to_sub'
      if (inputs.sugarGrams === '' || inputs.sugarGrams === null) {
        return {
          primary: { id: 'subGrams', label: 'Benötigte Menge', value: 0, formattedValue: '-' },
          error: 'Bitte geben Sie die Zuckermenge im Rezept in Gramm ein.',
        };
      }

      const rawSugar = inputs.sugarGrams !== undefined ? inputs.sugarGrams : 100;
      const sugarG = typeof rawSugar === 'number' ? rawSugar : parseFloat(String(rawSugar).replace(',', '.'));

      if (isNaN(sugarG)) {
        return {
          primary: { id: 'subGrams', label: 'Benötigte Menge', value: 0, formattedValue: '-' },
          error: 'Bitte geben Sie eine gültige Zahl für die Zuckermenge ein.',
        };
      }
      if (sugarG < 0) {
        return {
          primary: { id: 'subGrams', label: 'Benötigte Menge', value: 0, formattedValue: '-' },
          error: 'Die Zuckermenge darf nicht negativ sein.',
        };
      }
      const sub = inputs.substitute || 'erythrit';

      let subGrams = 0;
      let calPerG = 0;
      let liquidReductionMl = 0;
      let subName = 'Erythrit';

      if (sub === 'erythrit') {
        // Modellannahme 70 %: Erythrit = Zucker / 0,70
        subGrams = sugarToErythritG(sugarG);
        calPerG = 0;
        subName = 'Erythrit';
      } else if (sub === 'xylit') {
        subGrams = Math.round(sugarG * 1.0);
        calPerG = 2.4;
        subName = 'Xylit';
      } else if (sub === 'honey') {
        // Modellannahme 120 %: Honig = Zucker / 1,20 (ca. 83 g je 100 g Zucker)
        subGrams = Math.round(sugarG / 1.20);
        calPerG = 3.04;
        liquidReductionMl = sugarG * 0.20;
        subName = 'Honig';
      } else if (sub === 'agave') {
        // Modellannahme 125 %: Agavendicksaft = Zucker / 1,25 (80 g je 100 g Zucker)
        subGrams = Math.round(sugarG / 1.25);
        calPerG = 3.10;
        liquidReductionMl = sugarG * 0.20;
        subName = 'Agavendicksaft';
      } else if (sub === 'stevia') {
        subGrams = Math.round(sugarG * 1.0);
        calPerG = 0;
        subName = 'Stevia Streusüße 1:1';
      }

      const sugarKcal = sugarG * 4.0;
      const subKcal = subGrams * calPerG;
      const savedKcal = Math.max(0, sugarKcal - subKcal);

      return {
        primary: {
          id: 'subGrams',
          label: `Benötigte Menge ${subName}`,
          value: subGrams,
          formattedValue: `${formatMeasure(subGrams, 0)} g`,
          highlight: true,
        },
        secondary: [
          {
            id: 'originalSugar',
            label: 'Ausgangszucker im Rezept',
            value: sugarG,
            formattedValue: `${formatMeasure(sugarG, 0)} g`,
          },
          {
            id: 'savedCalories',
            label: 'Kaloriendifferenz',
            value: savedKcal,
            formattedValue: `ca. ${formatMeasure(Math.round(savedKcal), 0)} kcal Differenz`,
          },
          {
            id: 'liquidTip',
            label: 'Flüssigkeitsanpassung',
            value: liquidReductionMl,
            formattedValue: liquidReductionMl > 0
              ? `Richtwert: Teigflüssigkeit um ca. ${formatMeasure(Math.round(liquidReductionMl), 0)} ml insgesamt reduzieren (Faustregel 20 ml je 100 g ersetztem Zucker, rezeptabhängig)`
              : 'Der Rechner berechnet keine Anpassung der Teigflüssigkeit. Beachten Sie die Hinweise Ihres Rezepts.',
          },
        ],
        summaryText: `Für ${formatMeasure(sugarG, 0)} g Haushaltszucker benötigen Sie rechnerisch ca. ${formatMeasure(subGrams, 0)} g ${subName}. Die Süßkraftangabe ist eine Modellannahme; bei Mischprodukten und Fertigsüßen stets die Herstellerangaben auf der Packung beachten.`,
      };
    },
    formula: "Erythrit = Zucker ÷ 0,70; Agavendicksaft = Zucker ÷ 1,25; Honig = Zucker ÷ 1,20; Xylit = Zucker × 1,0; Zucker-Äquivalent = Erythrit × 0,70",
    formulaExplanation: "Die Umrechnung basiert auf standardisierten Süßkraftannahmen gegenüber Haushaltszucker (Saccharose = 100 %): Reines Erythrit ca. 70 % (Divisor 0,70; 100 g Zucker ≈ 143 g Erythrit), Agavendicksaft ca. 125 % (Divisor 1,25; 100 g Zucker ≈ 80 g Agave), Honig ca. 120 % (Divisor 1,20; 100 g Zucker ≈ 83 g Honig), Xylit 100 % (1:1). Da Süßkraft und Konsistenz je nach Produkt und Ernte variieren, dienen diese Faktoren als Orientierungsmodell; Herstellerhinweise auf der Verpackung haben Vorrang.",
    workedExample: {
      title: 'Beispiel: Kuchen mit 150 g Zucker auf Erythrit umstellen',
      description: 'Reines Erythrit besitzt rund 70 % Süßkraft: 150 g Zucker ÷ 0,70 = 214,29 g ≈ 214 g Erythrit.',
      inputs: { direction: 'sugar_to_sub', sugarGrams: 150, substitute: 'erythrit' },
      resultSummary: '214 g Erythrit (ca. 600 kcal Differenz)',
    },
    workedExamples: [
      {
        title: 'Beispiel 1: 150 g Zucker durch Erythrit ersetzen',
        description: 'Reines Erythrit besitzt rund 70 % Süßkraft: 150 g Zucker ÷ 0,70 = 214,29 g ≈ 214 g Erythrit.',
        inputs: { direction: 'sugar_to_sub', sugarGrams: 150, substitute: 'erythrit' },
        resultSummary: '214 g Erythrit (ca. 600 kcal Differenz)',
      },
      {
        title: 'Beispiel 2: 100 g Erythrit in Zucker-Süßkraft umrechnen',
        description: 'Umgekehrte Richtung: 100 g Erythrit × 0,70 = 70 g Zucker-Süßkraft.',
        inputs: { direction: 'erythrit_to_sugar', erythritGrams: 100 },
        resultSummary: '70 g Zucker-Äquivalent',
      },
    ],
    quickReference: [
      {
        title: 'Häufige Erythrit-Zucker-Umrechnungen',
        content: buildErythritQuickReference(),
      },
    ],
    content: {
      intro: 'Dieser Rechner vergleicht die Süßkraft von Haushaltszucker (Saccharose) und reinem Erythrit sowie Xylit für Rezepte und Backvorhaben.',
      sections: [
        {
          title: 'Wie viel Erythrit ersetzt 100 g Zucker?',
          content: 'Reines Erythrit besitzt ungefähr 70 Prozent der Süßkraft von Haushaltszucker. Mit dieser Annahme entsprechen 100 g Zucker rechnerisch rund 143 g Erythrit. Die Umrechnung vergleicht die Süße – sie garantiert nicht, dass ein Rezept mit der größeren Menge genauso gelingt. Beachten Sie bei Mischprodukten die Angaben auf der Verpackung.',
        },
        {
          title: 'Wie viel Gramm wiegt ein Esslöffel Erythrit? (Volumen vs. Gewicht)',
          content: 'Ein Esslöffel (EL) ist ein Hohlmaß für das Volumen (ca. 15 ml). Das tatsächliche Gewicht in Gramm hängt entscheidend von der Häufung und der Beschaffenheit des Erythrits ab:\n\n- **Gestrichener Esslöffel kristallines Erythrit:** ca. 10 bis 12 Gramm\n- **Gehäufter Esslöffel kristallines Erythrit:** ca. 15 bis 18 Gramm\n- **Puder-Erythrit:** durch das geringere Schüttgewicht oft nur ca. 8 bis 10 Gramm je gestrichenem EL\n\nWeil Löffelformen, Füllhöhen und Schüttdichten variieren, existiert keine universelle Gramm-pro-Esslöffel-Umrechnung. Beim Backen entscheidet das exakte Masseverhältnis – wiegen Sie Erythrit daher stets mit einer Küchenwaage ab.',
        },
        {
          title: 'Lässt sich Zucker durch Xylit ersetzen?',
          content: 'Xylit hat ungefähr die gleiche Süßkraft wie Zucker. Für einen Vergleich der Süße können Sie deshalb meist mit einem Verhältnis von 1:1 rechnen: 100 g Zucker entsprechen etwa 100 g Xylit. Prüfen Sie trotzdem, ob das Rezept für diesen Austausch geeignet ist.',
        },
        {
          title: 'Erythrit beim Backen: Warum Süße allein nicht reicht',
          content: 'Reines Erythrit gleicht zwar die Süßkraft von Zucker rechnerisch aus, verändert aber Teigvolumen, Feuchtigkeit und Backverhalten. Ausführliche Praxistipps, Teighinweise und Dosierungsempfehlungen finden Sie in unserem Ratgeber [Erythrit beim Backen: Wie viel brauchst du statt Zucker?](/ratgeber/erythrit-statt-zucker-backen/).',
        },
      ],
      details: 'Süßkraftannahmen im Vergleich zu Haushaltszucker (100 %): Xylit ca. 100 % (1:1), reines Erythrit ca. 70 % (Zucker ÷ 0,70; Rückrechnung Erythrit × 0,70), Agavendicksaft ca. 125 % (Zucker ÷ 1,25), Honig ca. 120 % (Zucker ÷ 1,20). Alle Faktoren sind Modellannahmen; produktspezifische Herstellerangaben und Rezeptanforderungen sind vorrangig zu beachten.',
    },
    faqs: [
      {
        question: 'Welche Verträglichkeits- und Sicherheitshinweise gelten für Haustiere?',
        answer: 'Zuckeralkohole können beim Menschen bei übermäßigem Verzehr abführend wirken. Für Hunde ist Xylit (Birkenzucker) lebensgefährlich giftig, da es eine massive Insulinausschüttung und akutes Leberversagen auslösen kann. Halten Sie xylithaltige Lebensmittel strikt von Hunden fern. Auch bei anderen Haustieren sollte der Verzehr vermieden werden.',
      },
      {
        question: 'Karamellisiert Erythrit beim Backen wie normaler Zucker?',
        answer: 'Nein. Erythrit bräunt und karamellisiert im Ofen nicht wie Haushaltszucker, Gebäck bleibt deshalb heller. Zudem neigt es beim Abkühlen zum Auskristallisieren und kann einen leicht kühlen Geschmackseffekt auf der Zunge hervorrufen.',
      },
    ],
    relatedSlugs: ['eiweiss-eigelb-ersatz-rechner', 'kalorien-rezept-rechner', 'cups-in-gramm-rechner', 'portionsrechner'],
    trustMeta: {
      lastReviewed: '2026-10-25',
      methodology: 'Süßkraftvergleich gegenüber Haushaltszucker (Saccharose = 100 %); Umrechnungstabellen werden aus demselben Faktor erzeugt wie das Rechnerergebnis.',
    },
  },
  {
    id: "backzeit-temperatur-umluft-oberhitze-rechner",
    slug: "backzeit-temperatur-umluft-oberhitze-rechner",
    name: "Backofen Umrechner (Umluft in Ober-/Unterhitze & Gasstufe)",
    shortName: "Backofen Umrechner",
    category: "kochen-backen",
    subcategory: "Backzutaten",
    metaTitle: 'Backofen Umrechner – Umluft in Ober-/Unterhitze',
    metaDescription: 'Rechnen Sie Backofentemperaturen um: Umluft / Heißluft zu Ober-/Unterhitze (Faustregel: 20°C Unterschied) inklusive Backzeitanpassung und passender Gasofen-Stufe.',
    h1: 'Backofen Umrechner – Umluft & Ober-/Unterhitze anpassen',
    shortDescription: 'Wandelt Backtemperatur und Backzeit zwischen Umluft und Ober-/Unterhitze um.',
    searchKeywords: ["backofen umrechner umluft in ober unterhitze","temperatur heissluft oberhitze 20 grad weniger","gasbackofen stufe temperatur tabelle","backzeit anpassen umluft heissluft"],
    inputs: [
          {
                "id": "temperature",
                "label": "Temperatur im Rezept",
                "type": "number",
                "defaultValue": 180,
                "min": 50,
                "max": 300,
                "step": 5,
                "unit": "°C"
          },
          {
                "id": "sourceMode",
                "label": "Rezeptangabe bezieht sich auf",
                "type": "select",
                "defaultValue": "topBottom",
                "options": [
                      {
                            "value": "topBottom",
                            "label": "Ober-/Unterhitze (im Rezept angegeben)"
                      },
                      {
                            "value": "convection",
                            "label": "Umluft / Heißluft (im Rezept angegeben)"
                      }
                ]
          },
          {
                "id": "bakeTimeMins",
                "label": "Backzeit im Rezept",
                "type": "number",
                "defaultValue": 45,
                "min": 5,
                "max": 240,
                "step": 5,
                "unit": "Minuten"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const temp = Number(inputs.temperature) || 180;
      const mode = inputs.sourceMode;
      const timeMins = Number(inputs.bakeTimeMins) || 45;
      
      let topBottomTemp = temp;
      let convectionTemp = temp - 20;
      let adaptedTime = timeMins;
      
      if (mode === 'convection') {
        convectionTemp = temp;
        topBottomTemp = temp + 20;
        adaptedTime = Math.round(timeMins * 1.10); // Ober/Unterhitze dauert ca. 10 % länger
      } else {
        // Rezept ist Ober/Unterhitze, Ziel ist Umluft
        adaptedTime = Math.round(timeMins * 0.90); // Umluft spart ca. 10 % Backzeit
      }
      
      // Gasbackofen Stufen (Faustregel: Stufe 1 ≈ 140°C, jede weitere Stufe +20°C):
      // Stufe = (Ober-/Unterhitze - 120) / 20
      const gasLevel = Math.max(1, Math.min(8, Math.round((topBottomTemp - 120) / 20)));
      
      return {
        primary: { id: 'targetTemp', label: mode === 'topBottom' ? 'Empfohlene Umluft-Temperatur' : 'Empfohlene Ober-/Unterhitze', value: mode === 'topBottom' ? convectionTemp : topBottomTemp, formattedValue: (mode === 'topBottom' ? convectionTemp : topBottomTemp) + ' °C', highlight: true },
        secondary: [
          { id: 'adaptedTime', label: 'Angepasste Backzeit ca.', value: adaptedTime, formattedValue: adaptedTime + ' Minuten (ca. ' + (mode === 'topBottom' ? '-10 % schneller' : '+10 % länger') + ')' },
          { id: 'gasLevel', label: 'Entsprechende Gasofen-Stufe', value: gasLevel, formattedValue: 'Stufe ' + gasLevel },
          { id: 'topBottomDisplay', label: 'Ober-/Unterhitze', value: topBottomTemp, formattedValue: topBottomTemp + ' °C' },
          { id: 'convectionDisplay', label: 'Umluft / Heißluft', value: convectionTemp, formattedValue: convectionTemp + ' °C' },
        ],
        summaryText: (mode === 'topBottom' ? temp + ' °C Ober-/Unterhitze entsprechen ca. ' + convectionTemp + ' °C Umluft' : temp + ' °C Umluft entsprechen ca. ' + topBottomTemp + ' °C Ober-/Unterhitze') + ' (Backzeit ca. ' + adaptedTime + ' Minuten, Gasofen Stufe ' + gasLevel + ').',
      };
    },
    formula: "Umluft = Ober-/Unterhitze - 20 °C; Gasstufe ≈ (Oberhitze °C - 120) / 20; Backzeit Umluft ≈ 90 % der Ober-/Unterhitze-Zeit",
    formulaExplanation: "Da der Ventilator bei Umluft die heiße Luft kontinuierlich und direkt an das Backgut bläst, ist die Wärmeübertragung wesentlich effizienter als bei stehender Luft.",
    workedExample: {
          "title": "Beispiel: Kuchenrezept verlangt 180 °C Ober-/Unterhitze für 50 Minuten",
          "inputValues": [
                {
                      "label": "Rezept",
                      "value": "180 °C Ober-/Unterhitze"
                },
                {
                      "label": "Zeit",
                      "value": "50 Minuten"
                }
          ],
          "steps": [
                "Umluft-Temperatur = 180 - 20 = 160 °C",
                "Umluft-Backzeit = 50 × 0,90 = 45 Minuten"
          ],
          "result": "160 °C Umluft für ca. 45 Minuten"
    },
    content: {
      intro: 'Dieser Ofenrechner rechnet Backtemperaturen und Backzeiten zwischen Umluft (Heißluft) und Ober-/Unterhitze verlässlich um.',
      details: 'Faustregel: Umluft = Ober-/Unterhitze minus 20 °C (z. B. 200 °C Ober-/Unterhitze entsprechen 180 °C Umluft). Durch den beschleunigten Wärmetransport per Gebläse verkürzt sich die Backzeit oft zusätzlich etwas; der Rechner setzt dafür 10 Prozent an.',
    },
    faqs: [
      { question: 'Wann sollte man Ober-/Unterhitze statt Umluft wählen?', answer: 'Für empfindliche Teige (Biskuit, Soufflés, Brot), da das Umluftgebläse die Teigoberfläche vorzeitig austrocknet und das Aufgehen behindern kann.' },
      { question: 'Kann man bei Umluft mehrere Bleche gleichzeitig backen?', answer: 'Ja, das ist der Hauptvorteil von Umluft: Da die heiße Luft zirkuliert, können 2 bis 3 Bleche auf verschiedenen Einschubebenen gleichmäßig gebacken werden.' },
    ],
    relatedSlugs: ['schokolade-temperieren-rechner', 'frittieroel-temperatur-rauchpunkt-rechner', 'temperatur-umrechner', 'backform-umrechner', 'pizza-teig-rechner'],
  },
  {
    id: "fleisch-kerntemperatur-garzeit-rechner",
    slug: "fleisch-kerntemperatur-garzeit-rechner",
    name: "Fleisch-Kerntemperatur- & Garzeit-Rechner (Rind, Schwein & Geflügel)",
    shortName: "Kerntemperatur-Rechner",
    category: "kochen-backen",
    subcategory: "Fleisch & Fisch",
    metaTitle: 'Kerntemperatur Rechner – Rind, Schwein, Hähnchen, Lamm',
    metaDescription: 'Finden Sie die perfekte Kerntemperatur und Garzeit für Rindersteak, Roastbeef, Schweinebraten, Pulled Pork, Hähnchen und Lammkeule nach Garstufen.',
    h1: 'Kerntemperatur Rechner – Perfekte Garstufe für Braten & Steak',
    shortDescription: 'Ermittelt Ziel-Kerntemperatur und Garzeit nach Fleischart und Garstufe.',
    searchKeywords: ["kerntemperatur fleisch tabelle rechner","roastbeef kerntemperatur medium 56 grad","schweinebraten kerntemperatur garzeit rechner","haehnchen gefluegel kerntemperatur sicher"],
    inputs: [
          {
                "id": "meatType",
                "label": "Fleischart & Zuschnitt",
                "type": "select",
                "defaultValue": "beefRoast",
                "options": [
                      {
                            "value": "beefSteak",
                            "label": "Rindersteak / Filet (Kurzgebraten)"
                      },
                      {
                            "value": "beefRoast",
                            "label": "Roastbeef / Rinderbraten (Niedriggaren)"
                      },
                      {
                            "value": "porkRoast",
                            "label": "Schweinebraten / Krustenbraten"
                      },
                      {
                            "value": "pulledPork",
                            "label": "Pulled Pork (Schweinenacken Smoker/Ofen)"
                      },
                      {
                            "value": "poultry",
                            "label": "Geflügel (Hähnchen, Pute – durchgegart)"
                      },
                      {
                            "value": "lamb",
                            "label": "Lammkeule / Lammkarree"
                      }
                ]
          },
          {
                "id": "doneness",
                "label": "Garstufe",
                "type": "select",
                "defaultValue": "medium",
                "options": [
                      {
                            "value": "rare",
                            "label": "Rare / Blutig (ca. 48-52 °C)"
                      },
                      {
                            "value": "mediumRare",
                            "label": "Medium Rare / Rosa Kern (ca. 53-56 °C – Steak-Favorit)"
                      },
                      {
                            "value": "medium",
                            "label": "Medium / Zartrosa (ca. 57-60 °C)"
                      },
                      {
                            "value": "wellDone",
                            "label": "Well Done / Vollständig durchgegart (ab 68-75 °C)"
                      }
                ]
          },
          {
                "id": "weightKg",
                "label": "Fleischgewicht",
                "type": "number",
                "defaultValue": 1.5,
                "min": 0.2,
                "max": 10,
                "step": 0.1,
                "unit": "kg"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const meat = inputs.meatType || 'beefRoast';
      const done = inputs.doneness || 'medium';
      const weight = inputs.weightKg !== undefined && inputs.weightKg !== '' ? Math.max(0, Number(inputs.weightKg)) : 1.5;
      
      let targetTemp = 58; // °C
      let ovenTemp = 120; // °C
      let minsPerKg = 60; // Minuten je kg
      
      if (meat === 'beefSteak') {
        ovenTemp = 100;
        minsPerKg = 40;
        if (done === 'rare') targetTemp = 50;
        else if (done === 'mediumRare') targetTemp = 54;
        else if (done === 'medium') targetTemp = 58;
        else targetTemp = 68;
      } else if (meat === 'beefRoast') {
        ovenTemp = 110; // Niedrigtemperatur
        minsPerKg = 80;
        if (done === 'rare') targetTemp = 52;
        else if (done === 'mediumRare') targetTemp = 55;
        else if (done === 'medium') targetTemp = 58;
        else targetTemp = 72;
      } else if (meat === 'porkRoast') {
        ovenTemp = 160;
        minsPerKg = 70;
        targetTemp = done === 'wellDone' ? 75 : 70; // BfR: im Kern mindestens 70 °C für 2 Minuten; rosa Garstufen gibt es hier nicht
      } else if (meat === 'pulledPork') {
        ovenTemp = 110;
        minsPerKg = 240; // Sehr langes Smoken
        targetTemp = 92; // Zartes Zerfasern erst ab 90-94 °C
      } else if (meat === 'poultry') {
        ovenTemp = 180;
        minsPerKg = 50;
        targetTemp = 75; // BfR: mindestens 70 °C für 2 Minuten im Kern; 75 °C lässt Spielraum für Messfehler
      } else if (meat === 'lamb') {
        ovenTemp = 140;
        minsPerKg = 60;
        targetTemp = done === 'rare' || done === 'mediumRare' ? 58 : done === 'medium' ? 64 : 74;
      }
      
      const totalTimeMins = Math.round(weight * minsPerKg);
      const hours = Math.floor(totalTimeMins / 60);
      const mins = totalTimeMins % 60;
      const durationText = hours > 0 ? hours + ' Std.' + (mins > 0 ? ' ' + mins + ' Min.' : '') : mins + ' Min.';

      return {
        primary: { id: 'targetCoreTemp', label: 'Optimale Ziel-Kerntemperatur', value: targetTemp, formattedValue: targetTemp + ' °C', highlight: true },
        secondary: [
          { id: 'estTime', label: 'Geschätzte Gardauer ca.', value: totalTimeMins, formattedValue: durationText },
          { id: 'ovenTemp', label: 'Empfohlene Ofentemperatur', value: ovenTemp, formattedValue: ovenTemp + ' °C' },
          { id: 'restingTime', label: 'Ruhezeit vor dem Anschneiden', value: 10, formattedValue: 'ca. 5 bis 10 Minuten (im Alufolien-Mantel)' },
        ],
        summaryText: 'Für ' + formatMeasure(weight, 2) + ' kg Fleisch wird eine Kerntemperatur von ' + targetTemp + ' °C empfohlen. Bei ' + ovenTemp + ' °C Ofentemperatur beträgt die Gardauer ca. ' + durationText.replace(/\.$/, '') + '.',
      };
    },
    formula: "Garzeit ≈ Fleischgewicht (kg) × Spezifische Min./kg; Messung an der dicksten Fleischstelle",
    formulaExplanation: "Ein Bratenthermometer muss stets an der dicksten Stelle des Fleischstücks platziert werden, ohne dabei Knochen zu berühren, da Knochen Hitze schneller leiten.",
    workedExample: {
          "title": "Beispiel: 1,5 kg Roastbeef Niedriggaren auf Medium Rare (55 °C)",
          "inputValues": [
                {
                      "label": "Fleisch",
                      "value": "Roastbeef 1,5 kg"
                },
                {
                      "label": "Garstufe",
                      "value": "Medium Rare"
                }
          ],
          "steps": [
                "Zielkerntemperatur = 55 °C",
                "Ofentemperatur = 110 °C",
                "Dauer: 1,5 kg × 80 Min. ≈ 120 Minuten (2 Stunden)"
          ],
          "result": "55 °C Kerntemperatur (ca. 2 Stunden Garzeit)"
    },
    content: {
      intro: 'Dieser Garzeitrechner ermittelt die Ziel-Kerntemperaturen für Rind, Schwein, Geflügel und Lamm mit Einstichthermometer für das perfekte Garergebnis (Rare, Medium, Well Done).',
      details: 'Das Bundesinstitut für Risikobewertung (BfR) empfiehlt, Fleisch so zu garen, dass im Kern mindestens zwei Minuten lang 70 °C erreicht werden; das tötet Keime wie Salmonellen und Campylobacter ab. Für Geflügel und Schwein nennt der Rechner deshalb keine rosa Garstufen (Schwein 70 °C, durch 75 °C; Geflügel immer 75 °C). Rare- und Medium-Werte für Rind und Lamm sind Garstufen für ganze Stücke, kein Hygienewert.',
    },
    faqs: [
      { question: 'Steigt die Kerntemperatur während der Ruhephase nach dem Braten noch an?', answer: 'Ja, durch den Temperaturausgleich zwischen heißer Fleischkruste und dem Kern steigt die Temperatur beim Ruhen in Alufolie noch um 2 bis 4 °C an (vorher aus der Pfanne nehmen!).' },
      { question: 'Wo sticht man das Fleischthermometer korrekt ein?', answer: 'Immer an der dicksten Stelle des Fleischstücks, ohne Knochen oder größere Fettpolster zu berühren, da Knochen Hitze schneller leiten und Messwerte verfälschen.' },
    ],
    relatedSlugs: ['fondue-raclette-mengen-rechner', 'frittieroel-temperatur-rauchpunkt-rechner', 'backzeit-temperatur-umluft-oberhitze-rechner', 'portionsrechner', 'salz-lake-poekel-rechner'],
  },
  {
    id: "pizza-teig-rechner",
    slug: "pizza-teig-rechner",
    name: "Pizzateig-Rechner (Hydratation 60–70 %, Mehl, Wasser & Hefe)",
    shortName: "Pizzateig-Rechner",
    category: "kochen-backen",
    subcategory: "Backzutaten",
    metaTitle: 'Pizza Teig Rechner – Neapolitanische Pizza Teigausbeute',
    metaDescription: 'Berechnen Sie die exakten Zutaten für echten neapolitanischen Pizzateig nach Ballenanzahl, Teiggewicht (z. B. 250 g) und gewünschter Hydratation.',
    h1: 'Pizza Teig Rechner – Mehl, Wasser, Hefe & Salz für Neapel-Pizza',
    shortDescription: 'Berechnet Pizzateig-Zutaten nach Hydratation und Ballenanzahl.',
    searchKeywords: ["pizza teig rechner neapolitanisch hydratation","pizzateig mehl wasser hefe salz berechnen","ballengewicht pizza 260g","pizzateig fuehrung reifezeit hefe gramm"],
    inputs: [
          {
                "id": "ballsCount",
                "label": "Anzahl Pizzen / Teigballen",
                "type": "number",
                "defaultValue": 4,
                "min": 1,
                "max": 100,
                "step": 1,
                "unit": "Pizzen"
          },
          {
                "id": "ballWeightG",
                "label": "Gewicht pro Teigballen",
                "type": "number",
                "defaultValue": 260,
                "min": 180,
                "max": 400,
                "step": 10,
                "unit": "g"
          },
          {
                "id": "hydrationPercent",
                "label": "Hydratation (Wasseranteil bezogen auf Mehl)",
                "type": "number",
                "defaultValue": 65,
                "min": 55,
                "max": 80,
                "step": 1,
                "unit": "%"
          },
          {
                "id": "saltPercent",
                "label": "Salzgehalt bezogen auf Mehl",
                "type": "number",
                "defaultValue": 3,
                "min": 2,
                "max": 4,
                "step": 0.1,
                "unit": "%"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const count = inputs.ballsCount !== undefined && inputs.ballsCount !== '' ? Math.max(0, Number(inputs.ballsCount)) : 4;
      const ballWeight = inputs.ballWeightG !== undefined && inputs.ballWeightG !== '' ? Math.max(0, Number(inputs.ballWeightG)) : 260;
      const totalDoughWeight = count * ballWeight;
      
      const hydrVal = inputs.hydrationPercent !== undefined && inputs.hydrationPercent !== '' ? Math.max(0, Number(inputs.hydrationPercent)) : 65;
      const saltVal = inputs.saltPercent !== undefined && inputs.saltPercent !== '' ? Math.max(0, Number(inputs.saltPercent)) : 3.0;
      const hydr = hydrVal / 100;
      const saltRate = saltVal / 100;
      // Frische Hefe: ca. 0.15 % bis 0.3 % bei 24h Reife
      const yeastRate = 0.002;
      
      // Bäckerformel: Teigmasse = Mehl + Wasser + Salz + Hefe
      // Teigmasse = Mehl * (1 + hydr + saltRate + yeastRate)
      const flourG = totalDoughWeight / (1 + hydr + saltRate + yeastRate);
      const waterG = flourG * hydr;
      const saltG = flourG * saltRate;
      const freshYeastG = flourG * yeastRate;
      const dryYeastG = freshYeastG / 3;
      
      return {
        primary: { id: 'flour', label: 'Mehl (Tipo 00 oder W300)', value: flourG, formattedValue: formatMeasure(flourG, 0) + ' g', highlight: true },
        secondary: [
          { id: 'water', label: 'Wasser (kalt)', value: waterG, formattedValue: formatMeasure(waterG, 0) + ' g (ml)', highlight: true },
          { id: 'salt', label: 'Meersalz fein', value: saltG, formattedValue: formatMeasure(saltG, 1) + ' g' },
          { id: 'freshYeast', label: 'Frische Hefe (für 24h Gare)', value: freshYeastG, formattedValue: formatMeasure(freshYeastG, 2) + ' g (trocken: ' + formatMeasure(dryYeastG, 2) + ' g)' },
          { id: 'totalDough', label: 'Gesamtteiggewicht', value: totalDoughWeight, formattedValue: formatMeasure(totalDoughWeight, 0) + ' g (' + count + ' Ballen à ' + ballWeight + ' g)' },
        ],
        summaryText: 'Für ' + count + ' Pizzen à ' + ballWeight + ' g (Hydratation ' + hydrVal + ' %) benötigen Sie ' + formatMeasure(flourG, 0) + ' g Mehl, ' + formatMeasure(waterG, 0) + ' g Wasser, ' + formatMeasure(saltG, 1) + ' g Salz und ' + formatMeasure(freshYeastG, 1) + ' g frische Hefe.',
      };
    },
    formula: "Mehl = Gesamtteig / (1 + Hydratation + Salzfaktor + Hefefaktor); Wasser = Mehl × Hydratation",
    formulaExplanation: "In der neapolitanischen Pizza-Tradition (AVPN) werden alle Zutaten als Prozentsatz der Mehlmenge (Bäckerprozente) angegeben. Eine Hydratation von 65 % bedeutet 650 g Wasser auf 1.000 g Mehl.",
    workedExample: {
          "title": "Beispiel: 4 neapolitanische Pizzen à 260 g mit 65 % Hydratation",
          "inputValues": [
                {
                      "label": "Ballen",
                      "value": "4 Stück à 260 g (1.040 g Teig)"
                },
                {
                      "label": "Wasser",
                      "value": "65 %"
                },
                {
                      "label": "Salz",
                      "value": "3 %"
                }
          ],
          "steps": [
                "Teilungsfaktor = 1 + 0,65 + 0,03 + 0,002 = 1,682",
                "Mehl = 1.040 / 1,682 = 618 g",
                "Wasser = 618 × 0,65 = 402 g",
                "Salz = 618 × 0,03 = 18,5 g"
          ],
          "result": "618 g Mehl, 402 g Wasser, 18,5 g Salz, ca. 1,2 g Hefe"
    },
    content: {
      intro: 'Dieser Teigrechner berechnet die neapolitanische Pizza nach Bäckerprozenten (Hydratation 60–70 %, Mehl Tipo 00, Hefe und Meersalz).',
      details: 'Hydratation = (Wassermenge / Mehlmenge) · 100. Für eine echte Pizza Napoletana werden ca. 60–65 % Wasser, 2,8–3,0 % Salz und minimale Hefemengen (0,1–0,2 % bei 24 Std. Teigruhe) verwendet. Ein Teigling wiegt idealerweise 250 bis 280 Gramm.',
    },
    faqs: [
      { question: 'Warum ist Mehl mit hohem W-Wert (z. B. Caputo Cuoco W > 300) für Pizza wichtig?', answer: 'Der W-Wert misst die Glutenstärke: Nur mehlstarke Weizenmehle können lange Gärzeiten von 24 bis 48 Stunden aushalten, ohne dass das Klebergerüst reißt.' },
      { question: 'Warum gehört in echten neapolitanischen Pizzateig kein Olivenöl?', answer: 'Bei extrem heißen Pizzaöfen (450–500 °C) verbrennt Öl und macht den Teig speckig; Öl wird nur bei Haushaltsöfen (250 °C) für mürbere Krusten empfohlen.' },
    ],
    relatedSlugs: ['hefe-umrechner', 'brot-backen-baeckermass-rechner', 'sauerteig-anstellgut-rechner'],
  },
  {
    id: "brot-backen-baeckermass-rechner",
    slug: "brot-backen-baeckermass-rechner",
    name: "Bäckerprozente-Rechner (Bäckermaß für Brot & Teigausbeute TA)",
    shortName: "Bäckerprozente-Rechner",
    category: "kochen-backen",
    subcategory: "Backzutaten",
    metaTitle: 'Bäckerprozente Rechner – Bäckermaß, Teigausbeute',
    metaDescription: 'Berechnen Sie Brotteige nach professionellen Bäckerprozenten (Mehl = 100 %) und Teigausbeute (TA 160 bis TA 180) für Mehl, Wasser, Salz und Sauerteig.',
    h1: 'Bäckerprozente Rechner – Teigausbeute (TA) & Rezeptskalierung',
    shortDescription: 'Berechnet Brotrezepte nach Bäckerprozenten bezogen auf 100 % Mehl.',
    searchKeywords: ["baeckerprozente rechner brot backen","teigausbeute ta berechnen formel ta 170","baeckermath zutaten mehl 100 prozent","brotteig zutaten rechner sauerteig"],
    inputs: [
          {
                "id": "targetLoafG",
                "label": "Gewünschtes Gesamtgewicht des Teiglings",
                "type": "number",
                "defaultValue": 1000,
                "min": 300,
                "max": 10000,
                "step": 50,
                "unit": "g Teig"
          },
          {
                "id": "hydrationPercent",
                "label": "Flüssigkeitsanteil / Wasser (z. B. 70 % = TA 170)",
                "type": "number",
                "defaultValue": 70,
                "min": 50,
                "max": 90,
                "step": 1,
                "unit": "%"
          },
          {
                "id": "saltPercent",
                "label": "Salzanteil (Standard 2,0 %)",
                "type": "number",
                "defaultValue": 2,
                "min": 1,
                "max": 3.5,
                "step": 0.1,
                "unit": "%"
          },
          {
                "id": "sourdoughPercent",
                "label": "Sauerteiganteil / Anstellgut bezogen auf Mehl",
                "type": "number",
                "defaultValue": 20,
                "min": 0,
                "max": 50,
                "step": 5,
                "unit": "%"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const totalG = inputs.targetLoafG !== undefined && inputs.targetLoafG !== '' ? Math.max(0, Number(inputs.targetLoafG)) : 1000;
      const waterPct = (inputs.hydrationPercent !== undefined && inputs.hydrationPercent !== '' ? Math.max(0, Number(inputs.hydrationPercent)) : 70) / 100;
      const saltPct = (inputs.saltPercent !== undefined && inputs.saltPercent !== '' ? Math.max(0, Number(inputs.saltPercent)) : 2.0) / 100;
      const sdPct = (inputs.sourdoughPercent !== undefined && inputs.sourdoughPercent !== '' ? Math.max(0, Number(inputs.sourdoughPercent)) : 20) / 100;
      
      // Bäckerprozente: Mehl ist immer 100 % (1.0)
      const totalSumPct = 1.0 + waterPct + saltPct + sdPct;
      
      const flourG = totalG / totalSumPct;
      const waterG = flourG * waterPct;
      const saltG = flourG * saltPct;
      const sourdoughG = flourG * sdPct;
      const ta = 100 + (waterPct * 100);
      
      return {
        primary: { id: 'flour', label: 'Hauptmehl (100 %)', value: flourG, formattedValue: formatMeasure(flourG, 0) + ' g', highlight: true },
        secondary: [
          { id: 'water', label: 'Schüttwasser', value: waterG, formattedValue: formatMeasure(waterG, 0) + ' g (ml)', highlight: true },
          { id: 'salt', label: 'Salz', value: saltG, formattedValue: formatMeasure(saltG, 1) + ' g' },
          { id: 'sourdough', label: 'Sauerteig / Vorteig', value: sourdoughG, formattedValue: formatMeasure(sourdoughG, 0) + ' g' },
          { id: 'taValue', label: 'Teigausbeute (TA)', value: ta, formattedValue: 'TA ' + Math.round(ta) },
        ],
        summaryText: 'Für einen ' + totalG + ' g Teigling bei TA ' + Math.round(ta) + ' benötigen Sie ' + formatMeasure(flourG, 0) + ' g Mehl, ' + formatMeasure(waterG, 0) + ' g Wasser, ' + formatMeasure(sourdoughG, 0) + ' g Sauerteig und ' + formatMeasure(saltG, 1) + ' g Salz.',
      };
    },
    formula: "Bäckerprozente: Zutat (%) = (Gewicht Zutat / Gewicht Mehl) × 100; Teigausbeute TA = (Teigmasse / Mehlmasse) × 100",
    formulaExplanation: "Im Bäckermaß ist die Gesamtmehlmenge immer die 100%-Basis. Eine Teigausbeute (TA) von 170 bedeutet, dass auf 100 Teile Mehl genau 70 Teile Wasser kommen.",
    workedExample: {
          "title": "Beispiel: 1.000 g Brotlaib mit TA 170 (70 % Wasser, 2 % Salz, 20 % Sauerteig)",
          "inputValues": [
                {
                      "label": "Teiggewicht",
                      "value": "1.000 g"
                },
                {
                      "label": "TA",
                      "value": "170 (70 %)"
                }
          ],
          "steps": [
                "Summe = 100 % + 70 % + 2 % + 20 % = 192 %",
                "Mehl = 1.000 g / 1,92 = 521 g",
                "Wasser = 521 × 0,70 = 365 g",
                "Sauerteig = 521 × 0,20 = 104 g",
                "Salz = 521 × 0,02 = 10,4 g"
          ],
          "result": "521 g Mehl, 365 g Wasser, 104 g Sauerteig, 10,4 g Salz"
    },
    content: {
      intro: 'Die Bäckerprozente (Baker\'s Percentage) setzen alle Rezeptzutaten (Wasser, Salz, Hefe, Sauerteig) ins prozentuale Verhältnis zur Gesamtmehlmenge (Mehl = 100 %).',
      details: 'Beispiel: 1.000 g Mehl (100 %) mit 70 % Hydratation (700 g Wasser), 2 % Salz (20 g Salz) und 20 % Sauerteig (200 g Sauerteig) ergeben 1.920 g Gesamtteigmasse.',
    },
    faqs: [
      { question: 'Was ist der Vorteil von Bäckerprozenten?', answer: 'Rezepte lassen sich blitzschnell auf jedes beliebige Teiggewicht skalieren, und der Bäcker erkennt sofort an den Prozentwerten die Teigausbeute und Teigkonsistenz.' },
      { question: 'Was bedeutet die Teigausbeute (TA)?', answer: 'TA = (Gesamtteiggewicht / Mehlmenge) · 100. Bei 1.000 g Mehl und 650 g Wasser beträgt die TA genau 165 (feste Teige TA 150–160, weiche Teige TA 170–185).' },
    ],
    relatedSlugs: ['pizza-teig-rechner', 'sauerteig-anstellgut-rechner', 'hefe-umrechner'],
  },
  {
    id: "alkohol-verkochungs-rechner",
    slug: "alkohol-verkochungs-rechner",
    name: "Alkohol beim Kochen & Backen Rechner (Verdampfung in Saucen)",
    shortName: "Alkohol beim Kochen",
    category: "kochen-backen",
    subcategory: "Kochen & Garen",
    metaTitle: 'Alkohol beim Kochen berechnen: Verdampfung in Sauce & Essen',
    metaDescription: 'Wie viel Alkohol bleibt beim Kochen, Backen und Schmoren im Essen? Berechnen Sie den verbleibenden Alkoholgehalt nach Zubereitungsart und Kochzeit.',
    h1: 'Alkohol beim Kochen und Backen berechnen',
    shortDescription: 'Berechnet den verbleibenden Alkoholgehalt in Speisen nach Kochzeit und Zubereitungsart auf Basis wissenschaftlicher USDA-Ernährungsdaten.',
    searchKeywords: [
      "alkohol beim kochen verdampfen",
      "alkohol verkochen tabelle usda",
      "wie viel alkohol verkocht beim kochen",
      "rotweinsauce alkoholgehalt nach kochzeit",
      "alkohol beim backen verfluechtigen",
      "weinsauce alkohol kinder",
    ],
    inputs: [
      {
        "id": "alcoholMl",
        "label": "Zugegebene Alkoholmenge (z. B. Rotwein, Weißwein, Bier)",
        "type": "number",
        "defaultValue": 250,
        "min": 10,
        "max": 2000,
        "step": 25,
        "unit": "ml"
      },
      {
        "id": "volPercent",
        "label": "Alkoholgehalt des Getränks",
        "type": "number",
        "defaultValue": 13,
        "min": 1,
        "max": 80,
        "step": 0.5,
        "unit": "Vol.-%"
      },
      {
        "id": "cookingMethod",
        "label": "Zubereitungsart & Kochzeit (nach USDA Nutrient Data)",
        "type": "select",
        "defaultValue": "simmer30",
        "options": [
          {
            "value": "flambee",
            "label": "Flambieren (kurz angezündet – ca. 75 % verbleibender Alkohol)"
          },
          {
            "value": "stir15",
            "label": "15 Minuten köcheln oder backen, untergerührt (ca. 40 % verbleibender Alkohol)"
          },
          {
            "value": "simmer30",
            "label": "30 Minuten leicht köcheln (ca. 35 % verbleibender Alkohol)"
          },
          {
            "value": "simmer60",
            "label": "1 Stunde köcheln (ca. 25 % verbleibender Alkohol)"
          },
          {
            "value": "simmer120",
            "label": "2 Stunden Schmorgericht (ca. 10 % verbleibender Alkohol)"
          },
          {
            "value": "simmer150",
            "label": "Über 2,5 Stunden geschmort (ca. 5 % verbleibender Alkohol)"
          }
        ]
      },
      {
        "id": "portionsCount",
        "label": "Anzahl Portionen des Gerichts",
        "type": "number",
        "defaultValue": 4,
        "min": 1,
        "max": 20,
        "step": 1,
        "unit": "Portionen"
      }
    ],
    calculate: (inputs: Record<string, any>) => {
      const ml = inputs.alcoholMl !== undefined && inputs.alcoholMl !== '' ? Math.max(0, Number(inputs.alcoholMl)) : 250;
      const vol = inputs.volPercent !== undefined && inputs.volPercent !== '' ? Math.max(0, Number(inputs.volPercent)) : 13;
      const portions = inputs.portionsCount !== undefined && inputs.portionsCount !== '' ? Math.max(1, Number(inputs.portionsCount)) : 4;
      
      // Reines Ethanol in Gramm (Dichte Ethanol ≈ 0.789 g/ml):
      const pureAlcoholMl = ml * (vol / 100);
      const pureAlcoholGramsInitial = pureAlcoholMl * 0.789;
      
      let retentionRate = 0.35; // 30 Min.
      if (inputs.cookingMethod === 'flambee') retentionRate = 0.75;
      else if (inputs.cookingMethod === 'stir15') retentionRate = 0.40;
      else if (inputs.cookingMethod === 'simmer60') retentionRate = 0.25;
      else if (inputs.cookingMethod === 'simmer120') retentionRate = 0.10;
      else if (inputs.cookingMethod === 'simmer150') retentionRate = 0.05;
      
      const remainingAlcoholGrams = pureAlcoholGramsInitial * retentionRate;
      const remainingPerPortionG = portions > 0 ? remainingAlcoholGrams / portions : 0;
      
      return {
        primary: { id: 'remainingGrams', label: 'Verbleibender Alkohol im Gericht gesamt', value: remainingAlcoholGrams, formattedValue: formatMeasure(remainingAlcoholGrams, 1) + ' g reiner Alkohol', highlight: true },
        secondary: [
          { id: 'perPortion', label: 'Alkoholmenge je Portion', value: remainingPerPortionG, formattedValue: formatMeasure(remainingPerPortionG, 2) + ' g je Portion' },
          { id: 'retentionPct', label: 'Verbliebener Anteil des Ausgangsalkohols', value: retentionRate * 100, formattedValue: (retentionRate * 100) + ' %' },
          { id: 'safetyHint', label: 'Eignung für Kinder & Schwangere', value: 0, formattedValue: remainingPerPortionG < 0.2 ? 'Nur noch Spuren – für Kinder und Schwangere trotzdem alkoholfrei kochen' : 'Nicht empfohlen für Schwangere & Kinder' },
        ],
        qualifications: [
          'Sicherheitshinweis: Die Berechnung dient rein kulinarischen Zwecken in der Küche. Kein Ergebnis dieser Seite darf herangezogen werden, um Fahrtauglichkeit, Verkehrssicherheit oder einen Blutalkoholwert zu beurteilen.',
          'Wissenschaftliche Basis: Standardisierte Nährwertdaten des US Department of Agriculture (USDA Table of Nutrient Retention Factors).',
          'Für Kinder, Schwangere und abstinent lebende Personen Speisen grundsätzlich alkoholfrei zubereiten.',
        ],
        basisSummary: [
          { label: 'Zugegebene Flüssigkeitsmenge', value: `${ml} ml` },
          { label: 'Alkoholgehalt der Zutat', value: `${vol} Vol.-%` },
          { label: 'Ausgangsalkohol reines Ethanol', value: `${formatMeasure(pureAlcoholGramsInitial, 1)} g` },
          { label: 'Portionsanzahl', value: `${portions} Portionen` },
        ],
        directAnswer: 'Von ursprünglich ' + formatMeasure(pureAlcoholGramsInitial, 1) + ' g reinem Alkohol verbleiben nach dem Kochen noch ca. ' + formatMeasure(remainingAlcoholGrams, 1) + ' g (' + (retentionRate * 100) + ' %) im gesamten Gericht bzw. ' + formatMeasure(remainingPerPortionG, 2) + ' g je Portion. Wichtiger Sicherheitshinweis: Nicht zur Beurteilung von Fahrtüchtigkeit oder Verkehrssicherheit geeignet.',
        summaryText: 'Von ursprünglich ' + formatMeasure(pureAlcoholGramsInitial, 1) + ' g reinem Alkohol verbleiben nach dem Garen noch rund ' + formatMeasure(remainingAlcoholGrams, 1) + ' g (' + (retentionRate * 100) + ' %) im Essen – das sind ca. ' + formatMeasure(remainingPerPortionG, 2) + ' g pro Portion. Hinweis: Dient rein küchentechnischen Zwecken, keine Aussage über Fahrtüchtigkeit.',
      };
    },
    formula: "Verbleibender Alkohol = Zugegebene Menge × Vol.-% × 0,789 × Rückhaltefaktor",
    formulaExplanation: "Entgegen dem Alltagsmythos verflüchtigt sich Alkohol beim Kochen keineswegs augenblicklich. Der verbleibende Alkoholgehalt sinkt kontinuierlich mit der Gardauer nach den Messreihen der USDA-Studie.",
    workedExample: {
      "title": "Beispiel: 250 ml Rotwein (13 Vol.-%) in 4 Portionen Gulasch, 2 Stunden geschmort",
      "inputValues": [
        { "label": "Zugegebener Wein", "value": "250 ml" },
        { "label": "Alkoholgehalt", "value": "13 Vol.-%" },
        { "label": "Kochzeit", "value": "2 Stunden (10 % Verbleib)" }
      ],
      "steps": [
        "Ausgangsalkohol = 250 ml × 0,13 × 0,789 g/ml = 25,6 g reines Ethanol",
        "Verbleib nach 2 Stunden = 25,6 g × 0,10 = 2,56 g im gesamten Gericht",
        "Je Portion (bei 4 Portionen) = 2,56 g ÷ 4 = 0,64 g reiner Alkohol"
      ],
      "result": "0,64 g reiner Alkohol pro Portion (2,56 g im gesamten Gericht)"
    },
    content: {
      intro: 'Entgegen der Annahme verkocht Alkohol beim Kochen und Schmoren von Wein- oder Biersaucen nur langsam und bleibt über längere Zeit nachweisbar. Mit unserem Küchenrechner ermitteln Sie den thermisch verbleibenden Alkoholgehalt in Saucen, Schmorgerichten und Gebäck.',
      details: 'Sicherheitshinweis zur Verkehrssicherheit: Die thermische Verdampfung von Ethanol beim Kochen oder Backen steht in keinem Zusammenhang mit dem menschlichen Alkoholabbau im Körper. Kein Ergebnis dieses Rechners darf als Entscheidungshilfe herangezogen werden, ob jemand ein Kraftfahrzeug führen darf, fahrtüchtig ist oder die notwendige Fahrtüchtigkeit besitzt. Untersuchungen des US Department of Agriculture (USDA): Beim Flambieren verbleiben ca. 75 % Alkohol, wird Alkohol nur in kochende Flüssigkeit gegeben und der Topf sofort vom Herd genommen, sogar ca. 85 %; nach 30 Minuten Köcheln noch ca. 35 %; erst nach 2,5 bis 3 Stunden Schmoren sinkt der Alkoholanteil auf ca. 5 Prozent.',
    },
    faqs: [
      { question: 'Verkocht Alkohol beim Kochen und Backen wirklich vollständig?', answer: 'Nein, das ist ein weit verbreiteter Irrglaube. Selbst nach 30 Minuten leichtem Köcheln verbleiben rund 35 Prozent des ursprünglich zugegebenen Alkohols in der Sauce. Erst nach zwei Stunden Schmorzeit sinkt der Wert auf rund zehn Prozent, nach zweieinhalb Stunden auf etwa fünf Prozent.' },
      { question: 'Darf das Ergebnis genutzt werden, um die Fahrtüchtigkeit zu prüfen?', answer: 'Nein, keinesfalls! Die Berechnung beschreibt ausschließlich physikalische Verdampfungsprozesse im Kochtopf. Sie liefert keinerlei Aussage über Blutalkoholkonzentrationen oder Fahrtüchtigkeit. Wer Alkohol konsumiert hat, darf sich keinesfalls auf Küchenberechnungen stützen, um über das Autofahren zu entscheiden.' },
      { question: 'Dürfen Kinder Gerichte essen, die mit Wein oder Bier zubereitet wurden?', answer: 'Nein. Da auch nach längerer Kochzeit nennenswerte Mengen Ethanol in der Sauce verbleiben und sich Kinder zudem an den typischen Alkoholgeschmack gewöhnen können, sollten Gerichte für Kinder, Schwangere und abstinente Personen stets komplett alkoholfrei zubereitet werden (z. B. mit Brühe, Traubensaft und Balsamico).' },
      { question: 'Warum verdampft Alkohol bei 78 °C nicht sofort aus der Sauce?', answer: '78 °C ist der Siedepunkt von reinem Alkohol. In einer Sauce ist der Alkohol stark mit Wasser verdünnt, und ein solches Gemisch siedet deutlich über 78 °C, umso näher an 100 °C, je weniger Alkohol es enthält. Der Alkohol entweicht deshalb nicht auf einen Schlag, sondern nach und nach zusammen mit dem Wasserdampf. Ein Deckel auf dem Topf bremst das zusätzlich.' },
    ],
    relatedSlugs: ['cocktail-alkoholgehalt-rechner', 'fleisch-kerntemperatur-garzeit-rechner', 'portionsrechner', 'wasser-reis-verhaeltnis-rechner'],
    trustMeta: {
      lastReviewed: '2026-10-07',
      sourceName: 'USDA Nutrient Data Laboratory (Ethanol Retention in Food Preparation)',
      methodology: 'Empirische Rückhaltefaktoren nach Garzeit und Kochmethode',
    },
  },
  {
    id: "eiweiss-eigelb-ersatz-rechner",
    slug: "eiweiss-eigelb-ersatz-rechner",
    name: "Ei-Ersatz-Rechner (Vegane Alternativen für Backen & Kochen)",
    shortName: "Ei-Ersatz-Rechner",
    category: "kochen-backen",
    subcategory: "Ernährung & Diät",
    metaTitle: 'Ei-Ersatz Rechner – Eier vegan ersetzen beim Backen & Kochen',
    metaDescription: 'Berechnen Sie die optimale Menge an pflanzlichem Ei-Ersatz beim Backen: Apfelmark, Banane, Chiasamen, Leinsamen oder Sojamehl je nach Eieranzahl.',
    h1: 'Ei-Ersatz Rechner – Vegane Alternativen für Rührkuchen & Waffeln',
    shortDescription: 'Ermittelt Mengenangaben für pflanzliche Ei-Alternativen beim Backen.',
    searchKeywords: ["ei ersatz rechner vegan backen","1 ei ersetzen durch apfelmus banane chiasamen","veganer eiersatz rührkuchen menge","leinsamen eiersatz verhaeltnis wasser"],
    inputs: [
          {
                "id": "eggsCount",
                "label": "Anzahl zu ersetzender Eier (Größe M)",
                "type": "number",
                "defaultValue": 2,
                "min": 1,
                "max": 12,
                "step": 1,
                "unit": "Eier"
          },
          {
                "id": "subType",
                "label": "Bevorzugter Ei-Ersatz",
                "type": "select",
                "defaultValue": "applesauce",
                "options": [
                      {
                            "value": "applesauce",
                            "label": "Apfelmark / Apfelmus (saftig für Rührkuchen – 60 bis 80 g je Ei)"
                      },
                      {
                            "value": "banana",
                            "label": "Reife Banane püriert (für süße Kuchen/Pancakes – 1/2 Banane je Ei)"
                      },
                      {
                            "value": "flaxseed",
                            "label": "Leinsamen-Ei / Chia-Ei (1 EL gemahlen + 3 EL Wasser je Ei)"
                      },
                      {
                            "value": "silkenTofu",
                            "label": "Seidentofu püriert (neutral für Quiches/Kuchen – 60 g je Ei)"
                      },
                      {
                            "value": "aquafaba",
                            "label": "Aquafaba / Kichererbsenwasser (für Eischnee/Baiser – 3 EL je Eiweiß)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const count = Number(inputs.eggsCount) || 1;
      const sub = inputs.subType;
      
      let amountStr = '';
      let unitStr = '';
      let tip = '';
      
      if (sub === 'applesauce') {
        amountStr = (count * 70) + ' g';
        tip = 'Macht Rührteige wunderbar saftig. Ideal für Schoko- und Gewürzkuchen; kein Eigengeschmack spürbar.';
      } else if (sub === 'banana') {
        amountStr = formatMeasure(count * 0.5, 1) + ' Banane(n) (ca. ' + (count * 50) + ' g)';
        tip = 'Sehr reife Banane mit der Gabel zerdrücken. Bringt Eigensüße mit – Zuckermenge im Teig evtl. leicht reduzieren!';
      } else if (sub === 'flaxseed') {
        amountStr = (count * 1) + ' EL gemahlene Leinsamen + ' + (count * 3) + ' EL warmes Wasser';
        tip = 'Leinsamen mit Wasser verrühren und 10 Minuten quellen lassen, bis eine gelartige Masse entsteht (hervorragende Bindung).';
      } else if (sub === 'silkenTofu') {
        amountStr = (count * 60) + ' g pürierter Seidentofu';
        tip = 'Perfekt für dichte Teige, Käsekuchen, Tartes und herzhafte Aufläufe, da völlig geschmacksneutral.';
      } else if (sub === 'aquafaba') {
        amountStr = (count * 3) + ' EL Kichererbsenwasser (ca. ' + (count * 45) + ' ml)';
        tip = 'Mit etwas Weinstein oder Zitronensaft aufschlagen wie echten Eischnee für Macarons, Mousse au Chocolat und Baiser.';
      }
      
      return {
        primary: { id: 'subAmount', label: 'Benötigte Ersatzmenge', value: count, formattedValue: amountStr, highlight: true },
        secondary: [
          { id: 'tip', label: 'Praxistipp zur Zubereitung', value: 0, formattedValue: tip },
          { id: 'standardEggs', label: 'Entspricht Hühnereiern', value: count, formattedValue: count + ' Ei(er) Größe M (ca. ' + (count * 50) + ' g ohne Schale)' },
        ],
        summaryText: 'Um ' + count + ' Ei(er) zu ersetzen, benötigen Sie ' + amountStr + '. ' + tip,
      };
    },
    formula: "1 Ei (M) ≈ 70 g Apfelmark ≈ 1/2 Banane ≈ 1 EL Leinsamen + 3 EL Wasser ≈ 60 g Seidentofu",
    formulaExplanation: "Hühnereier erfüllen beim Backen mehrere Funktionen: Bindung (Emulgator Lezithin im Eigelb), Feuchtigkeit und Triebkraft. Je nach Gebäckart eignet sich ein anderer Ersatz am besten.",
    workedExample: {
          "title": "Beispiel: Vegane Waffeln mit Ersatz für 2 Eier",
          "inputValues": [
                {
                      "label": "Eier",
                      "value": "2 Eier (Größe M)"
                },
                {
                      "label": "Ersatz",
                      "value": "Apfelmark"
                }
          ],
          "steps": [
                "2 Eier × 70 g Apfelmark = 140 g Apfelmark",
                "Teig wie gewohnt mit 1 TL extra Backpulver anrühren"
          ],
          "result": "140 g Apfelmark (ca. 4-5 gehäufte Esslöffel)"
    },
    content: {
      intro: 'Dieser Rezeptrechner ermittelt, wie viel pflanzlichen Ersatz Sie für eine bestimmte Zahl Hühnereier (Größe M, ohne Schale ca. 50 g) brauchen: Apfelmark, Banane, Leinsamen, Seidentofu oder Aquafaba.',
      details: '1 ganzes Ei lässt sich beim Backen durch 1 EL gemahlene Leinsamen in 3 EL Wasser (Leinsamen-Ei), etwa 70 g Apfelmark, eine halbe reife Banane oder 60 g Seidentofu ersetzen. Für Eischnee rechnet der Rechner mit 3 EL (ca. 45 ml) aufgeschlagenem Kichererbsenwasser (Aquafaba) je Eiweiß.',
    },
    faqs: [
      { question: 'Was kann man mit übrig gebliebenem Eiklar machen?', answer: 'Baisers (Meringue), Macarons, Eiweiß-Omelettes zubereiten oder portionsweise in Eiswürfelbehältern einfrieren (aufgetaut normal aufschlagbar).' },
      { question: 'Warum schlägt sich Eischnee nicht steif, wenn Spuren von Eigelb hineingelangen?', answer: 'Das Fett im Eigelb stört die Bildung des stabilen Proteingitters an den Luftbläschen; Schüssel und Rührbesen müssen absolut fettfrei sein.' },
    ],
    relatedSlugs: ['zucker-ersatz-rechner', 'cups-in-gramm-rechner', 'portionsrechner'],
  },
  {
    id: "wasser-reis-verhaeltnis-rechner",
    slug: "wasser-reis-verhaeltnis-rechner",
    name: "Reiskoch-Rechner (Wasser-Reis-Verhältnis & Garzeit nach Reissorte)",
    shortName: "Reiskoch-Rechner",
    category: "kochen-backen",
    subcategory: "Kochen & Garen",
    metaTitle: "Reis-Wasser-Rechner: Menge nach Reissorte berechnen",
    metaDescription: "Berechnen Sie die passende Wassermenge, Garzeit und Ausbeute für Basmati (1:1,5), Jasmin (1:1,3), Vollkorn (1:2,0), Sushi (1:1,2) und Risotto nach Quellmethode.",
    h1: "Reis-Wasser-Rechner: Menge nach Reissorte berechnen",
    shortDescription: "Berechnet die empfohlene Wassermenge, Kochzeit und Ausbeute für gängige Reissorten nach der Quellmethode im geschlossenen Topf sowie für Risotto.",
    searchKeywords: ["reis kochen verhaeltnis wasser reis", "quellmethode reis wasser berechnen", "basmati reis wasser menge gramm ml", "naturreis vollstreis garzeit wasser", "reis wasser rechner"],
    inputs: [
      {
        id: "riceGrams",
        label: "Reismenge (ungekocht)",
        type: "number",
        defaultValue: 200,
        min: 20,
        max: 3000,
        step: 25,
        unit: "g Reis"
      },
      {
        id: "riceType",
        label: "Reissorte & Garmethode",
        type: "select",
        defaultValue: "basmati",
        options: [
          {
            value: "basmati",
            label: "Basmati-Reis (1 : 1,5 – ca. 12–15 Min. Quellmethode)"
          },
          {
            value: "jasmine",
            label: "Jasmin-Reis / Duftreis (1 : 1,3 – ca. 12–14 Min. Quellmethode)"
          },
          {
            value: "wholegrain",
            label: "Vollkornreis / Naturreis (1 : 2,0 – ca. 35–45 Min. Quellmethode)"
          },
          {
            value: "sushi",
            label: "Sushi-Reis / Rundkorn (1 : 1,2 – ca. 15 Min. + 10 Min. Dämpfen)"
          },
          {
            value: "risotto",
            label: "Risotto-Reis (Arborio/Carnaroli – 1 : 3,0 Brühe im offenen Topf)"
          }
        ]
      }
    ],
    calculate: (inputs: Record<string, any>) => {
      const riceG = parseFloat(String(inputs.riceGrams).replace(',', '.'));
      if (isNaN(riceG) || riceG <= 0) {
        return {
          primary: { id: 'waterMl', label: 'Flüssigkeitsmenge', value: 0, formattedValue: '-' },
          error: 'Bitte geben Sie eine Reismenge größer als 0 Gramm ein.',
        };
      }

      const type = inputs.riceType || 'basmati';
      
      let waterRatio = 1.5;
      let cookMins = '12–15';
      let liquidLabel = 'Wasser';
      let methodNote = 'Quellmethode im geschlossenen Topf: Einmal aufkochen, dann bei kleinster Stufe mit fest schließendem Deckel sanft ziehen lassen.';
      let yieldFactor = 2.45;
      
      if (type === 'jasmine') {
        waterRatio = 1.3;
        cookMins = '12–14';
        // Höchstens Reis + Wasser (1 + 1,3 = 2,3) abzüglich etwas Dampf
        yieldFactor = 2.25;
        methodNote = 'Quellmethode im geschlossenen Topf: Jasminreis benötigt weniger Wasser (1 : 1,3), damit die aromatischen Körner leicht klebrig, aber nicht matschig werden.';
      } else if (type === 'wholegrain') {
        waterRatio = 2.0;
        cookMins = '35–45';
        yieldFactor = 2.50;
        methodNote = 'Quellmethode im geschlossenen Topf: Da Keimling und Silberhaut erhalten sind, benötigt Vollkornreis mehr Wasser (1 : 2,0) und eine längere Garzeit.';
      } else if (type === 'sushi') {
        waterRatio = 1.2;
        cookMins = '15 (+ 10 Min. Ruhen)';
        // Höchstens Reis + Wasser (1 + 1,2 = 2,2) abzüglich etwas Dampf
        yieldFactor = 2.15;
        methodNote = 'Quellmethode im geschlossenen Topf: Sushi-Reis nach 15 Min. Garzeit vom Herd nehmen und 10 Min. bei geschlossenem Deckel nachdämpfen lassen. Erst danach mit gewürztem Sushi-Essig vermengen.';
      } else if (type === 'risotto') {
        waterRatio = 3.0;
        cookMins = '20–25';
        liquidLabel = 'heiße Gemüse- oder Fleischbrühe';
        yieldFactor = 3.00;
        methodNote = 'Offener Topf: Risotto wird nicht im geschlossenen Topf gedämpft! Die heiße Brühe kellenweise unter regelmäßigem Rühren nachgießen, bis die Reiskörner sämig und bissfest sind.';
      }
      
      const waterMl = Math.round(riceG * waterRatio);
      const cookedWeightG = Math.round(riceG * yieldFactor);
      
      // Portions: do not describe tiny rice quantities (< 45 g) as full 1 portion
      let portionsFormatted = '';
      if (riceG < 45) {
        const fracSide = Number((riceG / 65).toFixed(1));
        const fracMain = Number((riceG / 115).toFixed(1));
        portionsFormatted = `ca. ${formatMeasure(fracSide, 1)} Portionen (Beilage: ca. 65 g p.P.) / ca. ${formatMeasure(fracMain, 1)} Portionen (Hauptgericht: ca. 115 g p.P.)`;
      } else {
        const portionsAsSide = Math.round(riceG / 65);
        const portionsAsMain = Math.max(1, Math.round(riceG / 115));
        const portionWord = (n: number) => (n === 1 ? 'Portion' : 'Portionen');
        portionsFormatted = `ca. ${portionsAsSide} ${portionWord(portionsAsSide)} (Beilage, Basis 65 g p.P.) / ca. ${portionsAsMain} ${portionWord(portionsAsMain)} (Hauptgericht, Basis 115 g p.P.)`;
      }
      
      // Salt guidance: scale grams and teaspoons dynamically (assumption: 1 level teaspoon table salt ≈ 5 g)
      const saltGrams = Math.round((riceG / 100) * 1.5 * 10) / 10;
      const tspEquiv = Number((saltGrams / 5).toFixed(1));
      let saltGuidance = '';
      if (type === 'risotto') {
        saltGuidance = 'Brühe ist in der Regel bereits gewürzt und gesalzen; bei Bedarf erst nach dem Garen abschmecken.';
      } else if (saltGrams < 2.5) {
        saltGuidance = `ca. ${formatMeasure(saltGrams, 1)} g (ca. 1 Prise bis 1/2 gestr. TL; Annahme: ca. 5 g je gestr. TL, optional)`;
      } else {
        saltGuidance = `ca. ${formatMeasure(saltGrams, 0)} g (ca. ${formatMeasure(tspEquiv, 1)} gestr. TL; Annahme: ca. 5 g je gestr. TL, optional nach Geschmack)`;
      }

      const liquidFormatted = formatMeasure(waterMl, 0) + ' ml ' + liquidLabel;
      const riceText = formatMeasure(riceG, 1);

      return {
        primary: {
          id: 'waterMl',
          label: 'Benötigte ' + (type === 'risotto' ? 'Brühe' : 'Wassermenge'),
          value: waterMl,
          formattedValue: liquidFormatted,
          highlight: true
        },
        secondary: [
          {
            id: 'cookTime',
            label: 'Empfohlene Garzeit',
            value: cookMins,
            formattedValue: cookMins + ' Minuten'
          },
          {
            id: 'cookedYield',
            label: 'Ergibt gekochten Reis',
            value: cookedWeightG,
            formattedValue: 'ca. ' + formatMeasure(cookedWeightG, 0) + ' g (Richtwert)'
          },
          {
            id: 'portions',
            label: 'Portionen',
            value: Math.max(1, Math.round(riceG / 65)),
            formattedValue: portionsFormatted
          },
          {
            id: 'saltGuidance',
            label: 'Salz-Empfehlung (optional)',
            value: saltGrams,
            formattedValue: saltGuidance
          }
        ],
        directAnswer: 'Für ' + riceText + ' g Reis benötigen Sie ' + liquidFormatted + ' bei einer Kochzeit von ca. ' + cookMins + ' Minuten.',
        summaryText: 'Für ' + riceText + ' g Reis (' + (type === 'risotto' ? 'Risotto-Methode' : 'Quellmethode 1 : ' + waterRatio.toFixed(1).replace('.', ',')) + ') benötigen Sie ' + liquidFormatted + '. Nach dem Garen erhalten Sie ca. ' + formatMeasure(cookedWeightG, 0) + ' g fertigen Reis.',
        qualifications: [
          methodNote,
          'Wasseraufnahme: Die Quellmethode basiert auf dem Gewichtsverhältnis (Gramm Reis zu Milliliter Wasser; 1 g Wasser = 1 ml). Beim Abmessen mit Tassen beachten, dass 1 Tasse Reis ca. 180–200 g wiegt, 1 Tasse Wasser jedoch ca. 240 ml.',
          'Ausbeute & Verdampfung: Die Fertigmenge ist ein Schätzwert bei vollständiger Flüssigkeitsaufnahme abzüglich geringer Verdampfung.',
          'Hinweis: Packungsangaben des Herstellers haben Vorrang, da Feuchtigkeitsgehalt und Korngröße je nach Ernte und Marke leicht variieren.'
        ]
      };
    },
    formula: "Wassermenge (ml) = Reismenge (g) × sortenspezifisches Verhältnis (1,2 bis 2,0 bei Quellmethode; 3,0 bei Risotto)",
    formulaExplanation: "Bei der Quellmethode gart der Reis in einem fest verschlossenen Topf. Da kaum Dampf entweicht, nimmt das Reiskorn die berechnete Wassermenge vollständig auf. Risotto hingegen verdunstet im offenen Topf mehr Flüssigkeit und benötigt daher ca. das Dreifache an Brühe.",
    workedExample: {
      title: "Beispiel: 200 g Basmatireis mit der Quellmethode kochen",
      description: "Klassische Zubereitung von 200 g Basmatireis nach der aromaschonenden Quellmethode im geschlossenen Topf auf dem Herd.",
      inputValues: [
        { label: "Reismenge", value: "200 g Basmati" },
        { label: "Wasser-Reis-Verhältnis", value: "1 : 1,5" }
      ],
      steps: [
        "Wassermenge berechnen: 200 g × 1,5 = 300 ml Wasser",
        "Reis in kaltem Wasser gründlich waschen, bis das Wasser klar bleibt",
        "Reis mit 300 ml Wasser und ca. 3 g Salz (ca. 1/2 gestr. TL) aufkochen",
        "Deckel schließen, Hitze auf kleinste Stufe reduzieren und 12–15 Minuten sanft quellen lassen",
        "Nach dem Garen kurz mit einer Gabel auflockern"
      ],
      result: "300 ml Wasser (ergibt ca. 490 g lockeren, servierfertigen Reis)"
    },
    content: {
      intro: "Die Quellmethode im geschlossenen Topf ist die aromaschonendste Art, Reis zuzubereiten: Die Körner garen in genau der Wassermenge, die sie aufnehmen können.",
      details: "Unterschiedliche Reissorten besitzen unterschiedliche Stärkestrukturen und Feuchtigkeitsaufnahmen. Für ein verlässliches Ergebnis stimmen die Mengenverhältnisse im geschlossenen Topf: Basmatireis (1 : 1,5), Jasminreis (1 : 1,3), Rundkorn- und Sushireis (1 : 1,2) sowie Vollkornreis (1 : 2,0). Risotto wird abweichend davon im offenen Topf mit ca. 1 : 3,0 heißer Brühe unter Rühren gegart.",
      sections: [
        {
          title: "Übersicht: Wasser-Reis-Verhältnisse und Garzeiten nach Reissorte",
          content: "Die folgende Richtwert-Tabelle basiert auf der klassischen Quellmethode im geschlossenen Kochtopf auf dem Herd:\n\n- **Basmati-Reis:** Verhältnis 1 : 1,5 (150 ml Wasser je 100 g Reis), ca. 12–15 Minuten Garzeit.\n- **Jasmin-Reis / Duftreis:** Verhältnis 1 : 1,3 (130 ml Wasser je 100 g Reis), ca. 12–14 Minuten Garzeit.\n- **Vollkornreis / Naturreis:** Verhältnis 1 : 2,0 (200 ml Wasser je 100 g Reis), ca. 35–45 Minuten Garzeit.\n- **Sushi-Reis:** Verhältnis 1 : 1,2 (120 ml Wasser je 100 g Reis), 15 Minuten Garzeit + 10 Minuten Dämpfen bei geschlossenem Deckel.\n- **Risotto (Arborio, Carnaroli):** Verhältnis 1 : 3,0 (300 ml heiße Brühe je 100 g Reis), 20–25 Minuten im offenen Topf unter ständigem Rühren.\n\n*Praxishinweis:* Bei Verwendung eines elektrischen Reiskochers gelten meist die herstellereigenen Markierungen im Innentopf (Messbecher-Prinzip)."
        },
        {
          title: "Reis waschen und salzen: Was ist sinnvoll?",
          content: "Gründliches Abspülen des Reises vor dem Kochen unter kaltem fließendem Wasser schwemmt überschüssige Oberflächenstärke ab. Dadurch kleben Basmati- und Langkornreissorten nach dem Garen weniger zusammen. Zudem kann das Waschen eventuelle produktionsbedingte Staubreste und anorganisches Arsen reduzieren.\n\nSalz ist beim Reiskochen eine reine Geschmacksfrage und keine technische Notwendigkeit: Der Rechner schlägt 1,5 Gramm Salz pro 100 Gramm Trockenreis vor, also knapp ein Drittel gestrichenen Teelöffel. Sushi-Reis wird traditionell erst nach dem Garen mit einer Mischung aus Reisessig, Zucker und Salz gewürzt."
        }
      ]
    },
    faqs: [
      {
        question: "Warum darf der Topfdeckel bei der Quellmethode nicht angehoben werden?",
        answer: "Wenn Sie den Deckel während der Quellzeit abnehmen, entweicht der heiße Wasserdampf schlagartig. Die Gartemperatur bricht ein und ein Teil der kalkulierten Flüssigkeit geht durch Verdampfung verloren, sodass der Reis am Ende ungleichmäßig gart oder am Topfboden ansetzt."
      },
      {
        question: "Wie viel Gramm ungekochter Reis entspricht einer Portion?",
        answer: "Als Beilage rechnen Sie mit ca. 60 bis 80 g ungekochtem Reis pro erwachsener Person (ergibt ca. 150 bis 200 g gekochten Reis). Bei reinen Reis-Hauptgerichten wie Reispfannen oder Curry kalkuliert man ca. 100 bis 125 g Trockenreis pro Person."
      },
      {
        question: "Gilt das Verhältnis für Volumen (Tassen) oder Gewicht (Gramm)?",
        answer: "Die angegebenen Verhältnisse beziehen sich auf das Verhältnis von Gramm Trockenreis zu Milliliter Wasser (1 g Wasser entspricht 1 ml). Wenn Sie mit Tassen messen, beachten Sie, dass 1 Tasse Reis (ca. 180–200 g) ein anderes Raumgewicht als 1 Tasse Wasser (ca. 240 ml) hat."
      }
    ],
    relatedSlugs: ['portionsrechner', 'nudeln-rohmaerk-gewicht-rechner', 'gramm-in-ml-rechner', 'alkohol-verkochungs-rechner'],
  },
  {
    id: "nudeln-rohmaerk-gewicht-rechner",
    slug: "nudeln-rohmaerk-gewicht-rechner",
    name: "Nudeln umrechnen: trocken, gekocht & Portionen",
    shortName: "Nudeln umrechnen",
    category: "kochen-backen",
    subcategory: "Kochen & Garen",
    metaTitle: "Nudeln pro Person: roh & gekocht umrechnen",
    metaDescription: "Wie viele Nudeln pro Person? Trockene und frische Nudeln für mehrere Personen planen und zwischen roh und gekocht umrechnen – mit anpassbarem Quellfaktor.",
    h1: "Nudel-Rechner: Menge pro Person und roh/gekocht umrechnen",
    shortDescription: "Planen Sie die Nudelmenge für mehrere Personen oder rechnen Sie ein Gewicht zwischen roh und gekocht um. Sie wählen Personenzahl bzw. Gramm und die Nudelsorte (trocken oder frisch) und erhalten Roh- und Gekochtgewicht samt Kochwasser – die Portionsgrößen sind anpassbare Richtwerte.",
    searchKeywords: ["nudeln rechner trocken gekocht gewicht faktor", "wieviel gramm nudeln pro person hauptgericht", "nudelportionen berechnen kinder erwachsene", "spaghetti menge gramm pro person", "nudeln umrechnen gekocht trocken", "nudeln pro person", "nudeln roh gekocht umrechnen", "frische nudeln pro person"],
    inputs: [
      {
        id: "mode",
        label: "Berechnungsmodus wählen",
        type: "select",
        defaultValue: "portion_plan",
        options: [
          {
            value: "portion_plan",
            label: "Portionen planen (Personen & Hunger)"
          },
          {
            value: "dry_to_cooked",
            label: "Trockengewicht → Gekochtgewicht"
          },
          {
            value: "cooked_to_dry",
            label: "Gekochtgewicht → Trockengewicht"
          }
        ]
      },
      {
        id: "factorPreset",
        label: "Quellfaktor (Nudelsorte & Garstufe)",
        type: "select",
        defaultValue: "aldente",
        options: [
          {
            value: "aldente",
            label: "Getrocknete Hartweizenpasta al dente (Faktor 2,3 – Standard)"
          },
          {
            value: "soft",
            label: "Weicher gekocht / Suppennudeln (Faktor 2,5)"
          },
          {
            value: "fresh",
            label: "Frische Pasta / Eierteigwaren (Faktor 1,5)"
          },
          {
            value: "custom",
            label: "Benutzerdefinierter Quellfaktor"
          }
        ]
      },
      {
        id: "customFactor",
        label: "Eigener Quellfaktor",
        type: "number",
        defaultValue: 2.3,
        min: 0.5,
        max: 5.0,
        step: 0.1,
        unit: "Faktor",
        dependsOn: { field: "factorPreset", value: "custom" }
      },
      {
        id: "personsCount",
        label: "Anzahl Personen",
        type: "number",
        defaultValue: 4,
        min: 1,
        max: 50,
        step: 1,
        unit: "Personen",
        dependsOn: { field: "mode", value: "portion_plan" }
      },
      {
        id: "mealType",
        label: "Mahlzeiten-Art & Hunger",
        type: "select",
        defaultValue: "mainDish",
        options: [
          {
            value: "mainDish",
            label: "Hauptgericht / normaler Hunger (110 g p.P. Trockennudeln)"
          },
          {
            value: "bigHunger",
            label: "Großer Hunger / Sportler (150 g p.P. Trockennudeln)"
          },
          {
            value: "sideDish",
            label: "Beilage / Vorspeise (70 g p.P. Trockennudeln)"
          },
          {
            value: "kids",
            label: "Kinderportion (55 g p.P. Trockennudeln)"
          },
          {
            value: "custom",
            label: "Eigener Richtwert in Gramm pro Person"
          }
        ],
        conditionalOptions: [
          {
            condition: { field: "factorPreset", value: "fresh" },
            options: [
              {
                value: "mainDish",
                label: "Hauptgericht / normaler Hunger (150 g p.P. ungekochte frische Pasta)"
              },
              {
                value: "bigHunger",
                label: "Großer Hunger / Sportler (200 g p.P. ungekochte frische Pasta)"
              },
              {
                value: "sideDish",
                label: "Beilage / Vorspeise (100 g p.P. ungekochte frische Pasta)"
              },
              {
                value: "kids",
                label: "Kinderportion (80 g p.P. ungekochte frische Pasta)"
              },
              {
                value: "custom",
                label: "Eigener Richtwert in Gramm pro Person"
              }
            ]
          }
        ],
        dependsOn: { field: "mode", value: "portion_plan" }
      },
      {
        id: "customGramsPerPerson",
        label: "Eigener Richtwert pro Person (Trockennudeln)",
        conditionalLabels: [
          {
            condition: { field: "factorPreset", value: "fresh" },
            label: "Eigener Richtwert pro Person (ungekochte frische Pasta)",
            unit: "g p.P. frisch"
          }
        ],
        type: "number",
        defaultValue: 100,
        min: 20,
        max: 400,
        step: 5,
        unit: "g p.P.",
        dependsOn: { field: "mealType", value: "custom" }
      },
      {
        id: "dryGrams",
        label: "Trockengewicht Nudeln",
        conditionalLabels: [
          {
            condition: { field: "factorPreset", value: "fresh" },
            label: "Ungekochte frische Pasta",
            unit: "g frisch"
          }
        ],
        type: "number",
        defaultValue: 250,
        min: 10,
        max: 5000,
        step: 10,
        unit: "g trocken",
        dependsOn: { field: "mode", value: "dry_to_cooked" }
      },
      {
        id: "cookedGrams",
        label: "Gekochtes Nudelgewicht (Wunschmenge)",
        type: "number",
        defaultValue: 500,
        min: 20,
        max: 10000,
        step: 10,
        unit: "g gekocht",
        dependsOn: { field: "mode", value: "cooked_to_dry" }
      }
    ],
    calculate: (inputs: Record<string, any>) => {
      const mode = inputs.mode || 'portion_plan';
      const factorPreset = inputs.factorPreset || 'aldente';
      const isFresh = factorPreset === 'fresh';

      // Resolve and strictly validate conversion factor
      let factor: number = PASTA_FACTORS.aldente;
      if (factorPreset === 'soft') {
        factor = PASTA_FACTORS.soft;
      } else if (factorPreset === 'fresh') {
        factor = PASTA_FACTORS.fresh;
      } else if (factorPreset === 'custom') {
        if (inputs.customFactor === undefined || inputs.customFactor === null || String(inputs.customFactor).trim() === '') {
          return {
            primary: { id: 'pastaResult', label: 'Ergebnis', value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie einen individuellen Quellfaktor ein (z. B. 2,3).'
          };
        }
        const parsedFactor = parseFloat(String(inputs.customFactor).replace(',', '.'));
        if (!Number.isFinite(parsedFactor) || parsedFactor <= 0) {
          return {
            primary: { id: 'pastaResult', label: 'Ergebnis', value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie einen positiven Quellfaktor größer als 0 ein (z. B. 2,3).'
          };
        }
        factor = parsedFactor;
      }

      const factorLabel = 'Faktor ' + factor.toFixed(1).replace('.', ',');
      // Deutsche Zahlen (1.500 g, 12,5 g) und Singular/Plural in allen Texten
      const gram = (v: number) => formatMeasure(v, 1);
      const personText = (n: number) => `${n} ${n === 1 ? 'Person' : 'Personen'}`;
      const portionText = (n: number) => `${n} ${n === 1 ? 'Portion' : 'Portionen'}`;
      const factorStepLabel = isFresh
        ? 'Quellfaktor frische Pasta'
        : factorPreset === 'soft'
          ? 'Quellfaktor weich gekocht'
          : factorPreset === 'custom'
            ? 'eigener Quellfaktor'
            : 'Quellfaktor Hartweizen al dente';
      const rawTerm = isFresh ? 'ungekochte frische Pasta' : 'Trockennudeln';
      const rawTitle = isFresh ? 'Frische Pasta (ungekocht)' : 'Trockennudeln';

      if (mode === 'portion_plan') {
        if (inputs.personsCount === undefined || inputs.personsCount === null || String(inputs.personsCount).trim() === '') {
          return {
            primary: { id: 'rawPasta', label: `Benötigte ${rawTitle}`, value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie die Anzahl der Personen ein.'
          };
        }
        const parsedPersons = parseInt(String(inputs.personsCount), 10);
        if (isNaN(parsedPersons) || parsedPersons <= 0) {
          return {
            primary: { id: 'rawPasta', label: `Benötigte ${rawTitle}`, value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie eine Personenzahl von mindestens 1 ein.'
          };
        }
        const persons = parsedPersons;

        const meal = inputs.mealType || 'mainDish';
        // Distinct portion models:
        // Dry pasta (factor ~2.3): 110 g dry yields ~253 g cooked
        // Fresh pasta (factor 1.5): 150 g fresh yields ~225 g cooked (fresh pasta contains 25–30% native moisture)
        const portionSet = isFresh ? PASTA_PORTIONS_G.fresh : PASTA_PORTIONS_G.dry;
        let rawPerPersonG: number = portionSet.mainDish;
        let mealLabel = isFresh ? 'Hauptgericht / normaler Hunger (150 g p.P. ungekochte frische Pasta)' : 'Hauptgericht / normaler Hunger (110 g p.P. Trockennudeln)';

        if (meal === 'bigHunger') {
          rawPerPersonG = portionSet.bigHunger;
          mealLabel = isFresh ? 'Großer Hunger / Sportler (200 g p.P. ungekochte frische Pasta)' : 'Großer Hunger / Sportler (150 g p.P. Trockennudeln)';
        } else if (meal === 'sideDish') {
          rawPerPersonG = portionSet.sideDish;
          mealLabel = isFresh ? 'Beilage / Vorspeise (100 g p.P. ungekochte frische Pasta)' : 'Beilage / Vorspeise (70 g p.P. Trockennudeln)';
        } else if (meal === 'kids') {
          rawPerPersonG = portionSet.kids;
          mealLabel = isFresh ? 'Kinderportion (80 g p.P. ungekochte frische Pasta)' : 'Kinderportion (55 g p.P. Trockennudeln)';
        } else if (meal === 'custom') {
          if (inputs.customGramsPerPerson === undefined || inputs.customGramsPerPerson === null || String(inputs.customGramsPerPerson).trim() === '') {
            return {
              primary: { id: 'rawPasta', label: `Benötigte ${rawTitle}`, value: 0, formattedValue: '–' },
              error: 'Bitte geben Sie eine Grammangabe pro Person ein.'
            };
          }
          const customG = parseFloat(String(inputs.customGramsPerPerson).replace(',', '.'));
          if (!Number.isFinite(customG) || customG <= 0) {
            return {
              primary: { id: 'rawPasta', label: `Benötigte ${rawTitle}`, value: 0, formattedValue: '–' },
              error: 'Bitte geben Sie eine gültige Grammangabe pro Person ein.'
            };
          }
          rawPerPersonG = customG;
          mealLabel = `Individuell (${gram(customG)} g p.P. ${rawTerm})`;
        }

        const totalRawG = Math.round(persons * rawPerPersonG);
        const totalCookedG = Math.round(totalRawG * factor);
        
        // Water guidance: 1 liter per 100 g raw pasta
        const waterLiters = Number(((totalRawG / 100) * 1.0).toFixed(1));
        const saltG = Math.round(waterLiters * 10);
        const recommendedPotLiters = Math.max(2, Math.ceil(waterLiters * 1.25));

        const packages500g = (!isFresh && totalRawG >= 500) ? ' (ca. ' + formatMeasure(totalRawG / 500, 1) + ' Packungen à 500 g)' : '';

        return {
          primary: {
            id: 'rawPasta',
            label: isFresh ? 'Benötigte frische Pasta (ungekocht)' : 'Benötigte Trockennudeln',
            value: totalRawG,
            formattedValue: gram(totalRawG) + ' g' + (isFresh ? ' frische Pasta' : packages500g),
            highlight: true
          },
          secondary: [
            {
              id: 'cookedPasta',
              label: 'Ergibt gekochte Pasta (ca.)',
              value: totalCookedG,
              formattedValue: formatMeasure(totalCookedG, 0) + ' g gekocht'
            },
            {
              id: 'waterReq',
              label: 'Kochwasser (Empfehlung: ca. 1 l je 100 g)',
              value: waterLiters,
              formattedValue: formatMeasure(waterLiters, 1) + ' Liter Wasser'
            },
            {
              id: 'saltReq',
              label: 'Salzmenge für Kochwasser (Empfehlung)',
              value: saltG,
              formattedValue: saltG + ' g Salz (ca. 10 g je Liter)'
            },
            {
              id: 'appliedFactor',
              label: 'Angewandter Quellfaktor',
              value: factor,
              formattedValue: factorLabel
            }
          ],
          basisSummary: [
            { label: 'Berechnungsmodus', value: 'Portionen planen (Personen & Hunger)' },
            {
              label: 'Nudelsorte / Quellfaktor',
              value: isFresh
                ? 'Frische Pasta / Eierteigwaren (Faktor 1,5)'
                : (factorPreset === 'soft'
                    ? 'Weicher gekocht / Suppennudeln (Faktor 2,5)'
                    : (factorPreset === 'custom'
                        ? `Benutzerdefinierter Quellfaktor (Faktor ${factor.toFixed(1).replace('.', ',')})`
                        : 'Getrocknete Hartweizenpasta al dente (Faktor 2,3 – Standard)'))
            },
            { label: 'Anzahl Personen', value: personText(persons) },
            { label: 'Mahlzeiten-Art & Hunger', value: mealLabel },
            { label: 'Portionsannahme p.P.', value: `${gram(rawPerPersonG)} g ${rawTerm} p.P.` }
          ],
          calculationSteps: [
            `Portionsannahme: ${personText(persons)} × ${gram(rawPerPersonG)} g ${rawTerm} p.P. = ${gram(totalRawG)} g ${rawTerm} (Rohgewicht)`,
            `Gekochte Ausbeute: ${gram(totalRawG)} g × ${factor.toFixed(1).replace('.', ',')} (${factorStepLabel}) = ca. ${formatMeasure(totalCookedG, 0)} g gekochte Pasta`,
            `Kochwasser nach Faustformel (ca. 1 l je 100 g): ${gram(totalRawG)} g ÷ 100 × 1,0 l = ${formatMeasure(waterLiters, 1)} Liter Wasser`,
            `Salzempfehlung (ca. 10 g je Liter): ${formatMeasure(waterLiters, 1)} l × 10 g = ${saltG} g Salz`
          ],
          directAnswer: 'Für ' + personText(persons) + ' (' + mealLabel + ') benötigen Sie ' + gram(totalRawG) + ' g ' + rawTerm + ', was bei ' + factorLabel + ' ca. ' + formatMeasure(totalCookedG, 0) + ' g servierfertiger Pasta entspricht.',
          summaryText: 'Für ' + personText(persons) + ' benötigen Sie ' + gram(totalRawG) + ' g ' + rawTerm + ' (' + gram(rawPerPersonG) + ' g p.P.). Beim Kochen saugt die Pasta Wasser auf und ergibt bei ' + factorLabel + ' ca. ' + formatMeasure(totalCookedG, 0) + ' g fertige Nudeln.',
          qualifications: [
            'Empfohlene Topfgröße: Mindestens ' + recommendedPotLiters + ' Liter Topfvolumen, damit das Kochwasser nach dem Hineingeben der Pasta ausreichend Raum hat.',
            isFresh
              ? 'Frische Eierteig-Pasta aus dem Kühlregal enthält bereits ca. 25–30 % Eigenfeuchtigkeit und quillt mit Faktor 1,5 deutlich weniger als Hartweizen-Trockennudeln. Die Richtwerte (150 g p.P. ungekochte frische Pasta ergeben ca. 225 g gekocht gegenüber 110 g p.P. Trockennudeln mit ca. 253 g gekocht) stellen separate praxisnahe Portionsorientierungen dar und sind kein identisches Ausbeutegewicht.'
              : 'Klassische getrocknete Hartweizenpasta al dente quillt mit Faktor 2,3 (110 g Rohgewicht ergeben ca. 253 g gekochte Pasta).',
            'Kochwasser und Salz sind praktische Zubereitungsempfehlungen (10-100-1000-Regel) und stellen keine Mindestverzehrmengen dar.'
          ]
        };
      } else if (mode === 'dry_to_cooked') {
        if (inputs.dryGrams === undefined || inputs.dryGrams === null || String(inputs.dryGrams).trim() === '') {
          return {
            primary: { id: 'cookedPasta', label: 'Gekochtes Nudelgewicht', value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie das ungekochte Nudelgewicht in Gramm ein.'
          };
        }
        const rawG = parseFloat(String(inputs.dryGrams).replace(',', '.'));
        if (!Number.isFinite(rawG) || rawG <= 0) {
          return {
            primary: { id: 'cookedPasta', label: 'Gekochtes Nudelgewicht', value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie ein ungekochtes Gewicht größer als 0 Gramm ein.'
          };
        }

        const totalCookedG = Math.round(rawG * factor);
        const waterLiters = Number(((rawG / 100) * 1.0).toFixed(1));
        const saltG = Math.round(waterLiters * 10);
        const portionRef = isFresh ? 150 : 100;
        const portions = Math.max(1, Math.round(rawG / portionRef));

        return {
          primary: {
            id: 'cookedPasta',
            label: 'Gekochtes Nudelgewicht',
            value: totalCookedG,
            formattedValue: formatMeasure(totalCookedG, 0) + ' g gekocht',
            highlight: true
          },
          secondary: [
            {
              id: 'dryPasta',
              label: `Ausgangsgewicht (${rawTitle})`,
              value: rawG,
              formattedValue: gram(rawG) + ' g ' + (isFresh ? 'frische Pasta' : 'Trockennudeln')
            },
            {
              id: 'estimatedPortions',
              label: 'Entspricht ca.',
              value: portions,
              formattedValue: `ca. ${portions} Hauptgericht-${portions === 1 ? 'Portion' : 'Portionen'} (à ${portionRef} g ${isFresh ? 'frisch' : 'trocken'})`
            },
            {
              id: 'waterReq',
              label: 'Kochwasser (Empfehlung: ca. 1 l je 100 g)',
              value: waterLiters,
              formattedValue: formatMeasure(waterLiters, 1) + ' Liter Wasser'
            },
            {
              id: 'saltReq',
              label: 'Salzmenge für Kochwasser (Empfehlung)',
              value: saltG,
              formattedValue: saltG + ' g Salz (ca. 10 g je Liter)'
            },
            {
              id: 'appliedFactor',
              label: 'Quellfaktor',
              value: factor,
              formattedValue: factorLabel
            }
          ],
          basisSummary: [
            { label: 'Berechnungsmodus', value: 'Trockengewicht → Gekochtgewicht' },
            {
              label: 'Nudelsorte / Quellfaktor',
              value: isFresh
                ? 'Frische Pasta / Eierteigwaren (Faktor 1,5)'
                : (factorPreset === 'soft'
                    ? 'Weicher gekocht / Suppennudeln (Faktor 2,5)'
                    : (factorPreset === 'custom'
                        ? `Benutzerdefinierter Quellfaktor (Faktor ${factor.toFixed(1).replace('.', ',')})`
                        : 'Getrocknete Hartweizenpasta al dente (Faktor 2,3 – Standard)'))
            },
            { label: isFresh ? 'Ausgangsgewicht (frische Pasta)' : 'Ausgangsgewicht (Trockennudeln)', value: `${gram(rawG)} g ${rawTerm}` },
            { label: 'Ergebnis (gekocht)', value: `ca. ${formatMeasure(totalCookedG, 0)} g gekocht` }
          ],
          calculationSteps: [
            `Ausgangsgewicht: ${gram(rawG)} g ${rawTerm}`,
            `Gekochte Ausbeute: ${gram(rawG)} g × ${factor.toFixed(1).replace('.', ',')} (${factorStepLabel}) = ca. ${formatMeasure(totalCookedG, 0)} g gekochte Pasta`,
            `Kochwasser nach Faustformel (ca. 1 l je 100 g): ${gram(rawG)} g ÷ 100 × 1,0 l = ${formatMeasure(waterLiters, 1)} Liter Wasser`,
            `Salzempfehlung: ${formatMeasure(waterLiters, 1)} l × 10 g = ${saltG} g Salz`,
            `Portionen-Richtwert: ${gram(rawG)} g ÷ ${portionRef} g p.P. = ca. ${portionText(portions)}`
          ],
          directAnswer: gram(rawG) + ' g ' + rawTerm + ' ergeben bei ' + factorLabel + ' ca. ' + formatMeasure(totalCookedG, 0) + ' g servierfertige gekochte Pasta.',
          summaryText: gram(rawG) + ' g ' + rawTerm + ' ergeben nach dem Kochen mit ' + factorLabel + ' rund ' + formatMeasure(totalCookedG, 0) + ' g fertige Nudeln. Empfohlen werden ca. ' + formatMeasure(waterLiters, 1) + ' l Kochwasser und ' + saltG + ' g Salz.',
          qualifications: [
            'Wasseraufnahme variiert je nach Nudelform und Kochzeit: Al-dente-Biss ergibt ca. Faktor 2,2 bis 2,3; weicher gekochte Nudeln bis zu 2,5. Frische Pasta nimmt durch Eigenfeuchte nur ca. Faktor 1,5 auf.',
            'Herstellerhinweise auf der Verpackung haben Vorrang vor rechnerischen Richtwerten.'
          ]
        };
      } else {
        // mode === 'cooked_to_dry'
        if (inputs.cookedGrams === undefined || inputs.cookedGrams === null || String(inputs.cookedGrams).trim() === '') {
          return {
            primary: { id: 'rawPasta', label: isFresh ? 'Benötigte frische Pasta (ungekocht)' : 'Benötigte Trockennudeln', value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie die gekochte Wunschmenge in Gramm ein.'
          };
        }
        const cookedG = parseFloat(String(inputs.cookedGrams).replace(',', '.'));
        if (!Number.isFinite(cookedG) || cookedG <= 0) {
          return {
            primary: { id: 'rawPasta', label: isFresh ? 'Benötigte frische Pasta (ungekocht)' : 'Benötigte Trockennudeln', value: 0, formattedValue: '–' },
            error: 'Bitte geben Sie eine gekochte Wunschmenge größer als 0 Gramm ein.'
          };
        }

        const totalRawG = Math.round(cookedG / factor);
        const waterLiters = Number(((totalRawG / 100) * 1.0).toFixed(1));
        const saltG = Math.round(waterLiters * 10);
        const portionRef = isFresh ? 150 : 100;
        const portions = Math.max(1, Math.round(totalRawG / portionRef));

        return {
          primary: {
            id: 'rawPasta',
            label: isFresh ? 'Benötigte frische Pasta (ungekocht)' : 'Benötigte Trockennudeln',
            value: totalRawG,
            formattedValue: gram(totalRawG) + ' g ' + (isFresh ? 'frisch (ungekocht)' : 'trocken'),
            highlight: true
          },
          secondary: [
            {
              id: 'cookedPasta',
              label: 'Gewünschte Fertigmenge (gekocht)',
              value: cookedG,
              formattedValue: formatMeasure(cookedG, 0) + ' g gekocht'
            },
            {
              id: 'estimatedPortions',
              label: 'Entspricht ca.',
              value: portions,
              formattedValue: `ca. ${portions} Hauptgericht-${portions === 1 ? 'Portion' : 'Portionen'} (à ${portionRef} g ${isFresh ? 'frisch' : 'trocken'})`
            },
            {
              id: 'waterReq',
              label: 'Kochwasser (Empfehlung: ca. 1 l je 100 g)',
              value: waterLiters,
              formattedValue: formatMeasure(waterLiters, 1) + ' Liter Wasser'
            },
            {
              id: 'saltReq',
              label: 'Salzmenge für Kochwasser (Empfehlung)',
              value: saltG,
              formattedValue: saltG + ' g Salz'
            },
            {
              id: 'appliedFactor',
              label: 'Quellfaktor',
              value: factor,
              formattedValue: factorLabel
            }
          ],
          basisSummary: [
            { label: 'Berechnungsmodus', value: 'Gekochtgewicht → Trockengewicht' },
            {
              label: 'Nudelsorte / Quellfaktor',
              value: isFresh
                ? 'Frische Pasta / Eierteigwaren (Faktor 1,5)'
                : (factorPreset === 'soft'
                    ? 'Weicher gekocht / Suppennudeln (Faktor 2,5)'
                    : (factorPreset === 'custom'
                        ? `Benutzerdefinierter Quellfaktor (Faktor ${factor.toFixed(1).replace('.', ',')})`
                        : 'Getrocknete Hartweizenpasta al dente (Faktor 2,3 – Standard)'))
            },
            { label: 'Gewünschte Fertigmenge (gekocht)', value: `${formatMeasure(cookedG, 0)} g gekocht` },
            { label: isFresh ? 'Ergebnis Rohgewicht (frische Pasta)' : 'Ergebnis Rohgewicht (Trockennudeln)', value: `${gram(totalRawG)} g ${rawTerm}` }
          ],
          calculationSteps: [
            `Gewünschte Fertigmenge: ${formatMeasure(cookedG, 0)} g gekochte Pasta`,
            `Rückrechnung Rohgewicht: ${formatMeasure(cookedG, 0)} g ÷ ${factor.toFixed(1).replace('.', ',')} (${factorStepLabel}) = ca. ${gram(totalRawG)} g ${rawTerm}`,
            `Kochwasser nach Faustformel (ca. 1 l je 100 g): ${gram(totalRawG)} g ÷ 100 × 1,0 l = ${formatMeasure(waterLiters, 1)} Liter Wasser`,
            `Salzempfehlung: ${formatMeasure(waterLiters, 1)} l × 10 g = ${saltG} g Salz`,
            `Portionen-Richtwert: ${gram(totalRawG)} g ÷ ${portionRef} g p.P. = ca. ${portionText(portions)}`
          ],
          directAnswer: 'Für ' + formatMeasure(cookedG, 0) + ' g gekochte Pasta wiegen Sie ca. ' + gram(totalRawG) + ' g ' + rawTerm + ' ab (bei ' + factorLabel + ').',
          summaryText: 'Um ca. ' + formatMeasure(cookedG, 0) + ' g servierfertige Nudeln zu erhalten, wiegen Sie vor dem Kochen ' + gram(totalRawG) + ' g ' + rawTerm + ' ab (Quellfaktor ' + factor.toFixed(1).replace('.', ',') + ').',
          qualifications: [
            `Rückrechnung: Rohgewicht = Gekochtes Gewicht ÷ Quellfaktor (${factor.toFixed(1).replace('.', ',')}).`,
            'Der Quellfaktor ist ein Richtwert; Garzeit und Teigbeschaffenheit beeinflussen die tatsächliche Ausbeute.'
          ]
        };
      }
    },
    formula: "Gekochtgewicht = Trockengewicht × Quellfaktor (Standard 2,3); Trockengewicht = Gekochtgewicht ÷ Quellfaktor; Wasser = 1 l je 100 g Trockennudeln",
    formulaExplanation: "Getrocknete Hartweizen-Pasta quillt beim Kochen durch Stärkeverkleisterung und Wasseraufnahme auf etwa das 2,2- bis 2,5-fache ihres Trockengewichts an (Standardwert al dente: 2,3). Frische Pasta aus dem Kühlregal enthält bereits 25–30 % Feuchtigkeit und nimmt daher nur ca. 50 % Wasser auf (Faktor ca. 1,5).",
    workedExample: {
      title: "Beispiel: 4 Personen Hauptgericht mit Hartweizenspaghetti al dente",
      description: "Portionsplanung für 4 Erwachsene als Hauptgericht mit getrockneten Hartweizenspaghetti bei Quellfaktor 2,3 (al dente) inklusive Kochwasser- und Salzempfehlung nach der 10-100-1000-Regel.",
      inputValues: [
        { label: "Personen", value: "4 Erwachsene" },
        { label: "Mahlzeit", value: "Hauptgericht (110 g p.P. Trockennudeln)" },
        { label: "Quellfaktor", value: "2,3 (al dente)" }
      ],
      steps: [
        "Trockengewicht berechnen: 4 Personen × 110 g = 440 g Trockennudeln",
        "Gekochte Ausbeute berechnen: 440 g × 2,3 = 1.012 g gekochte Pasta",
        "Kochwasser nach der 10-100-1000-Regel: 440 g ÷ 100 = 4,4 Liter Wasser",
        "Salzbedarf: 4,4 Liter × 10 g = 44 g Salz",
        "Topfwahl: Bei 4,4 l Wasser mindestens einen 6-Liter-Topf nutzen (Wassermenge × 1,25, aufgerundet), damit das Wasser beim Kochen nicht überschäumt"
      ],
      result: "440 g Trockennudeln ergeben ca. 1.012 g gekochte Pasta (in 4,4 l Wasser mit 44 g Salz)"
    },
    quickReference: [
      {
        title: "Nudeln pro Person: Richtwerte dieses Rechners",
        content: buildPastaQuickReference()
      }
    ],
    content: {
      intro: "Dieser Nudelrechner plant die Nudelmenge pro Person für Familie und Gäste, rechnet Trockengewichte in gekochte Pasta um und ermittelt die Rückrechnung für Rezeptangaben.",
      details: "Getrocknete Hartweizennudeln nehmen beim Kochen Wasser auf und verdoppeln bis verdreifachen ihr Gewicht (Faktor 2,2 bis 2,5). Frische Eierteig-Pasta quillt durch vorhandene Eigenfeuchte deutlich weniger (Faktor ca. 1,5). Als Richtwert für ein Hauptgericht gelten 100 bis 125 g Trockenpasta pro Person.",
      sections: [
        {
          title: "Umrechnungstabelle: Trockengewicht in gekochte Nudeln (Faktor 2,3 al dente)",
          content: buildPastaConversionTable()
        },
        {
          title: "Unterschied zwischen getrockneter Pasta und frischen Nudeln",
          content: "Getrocknete Pasta (Pasta secca) aus 100 % Hartweizengrieß hat nur ca. 12 % Restfeuchte und bindet beim Kochen sehr viel Wasser (Quellfaktor 2,2 bis 2,5; Standard al dente 2,3). Frische Pasta aus dem Kühlregal oder selbst gemachter Pastateig enthält bereits ca. 25 bis 30 % Wasser und frisches Ei. Sie nimmt beim kurzen Sieden nur noch ca. 50 % ihres Eigengewichts an Wasser auf (Quellfaktor 1,4 bis 1,6; Richtwert 1,5).\n\nWenn ein Rezept 200 g gekochte Pasta verlangt, benötigen Sie bei getrockneten Nudeln ca. 87 g Rohgewicht, bei frischen Nudeln jedoch ca. 133 g."
        },
        {
          title: "Die 10-100-1000-Faustregel für Nudelwasser",
          content: "In der italienischen Küche gilt für das Kochen von getrockneten Nudeln die einfache Merkformel **10 - 100 - 1000**:\n\n- **10 Gramm Salz**\n- auf **100 Gramm Pasta**\n- in **1.000 Milliliter (1 Liter) Wasser**.\n\n*Wichtig:* Rechnen Sie für 440 g Pasta rechnerisch mit 4,4 Liter Wasser. Verwenden Sie dafür einen Topf mit mindestens 6 Liter Fassungsvermögen, damit das siedende Nudelwasser nach der Pastazugabe nicht überkocht."
        }
      ]
    },
    faqs: [
      {
        question: "Wie rechnet man 100 g trockene Nudeln in gekocht um?",
        answer: "100 g getrocknete Hartweizennudeln ergeben nach dem Kochen al dente ca. 230 g gekochte Pasta (Faktor 2,3). Bei weicher gekochten Nudeln entstehen bis zu 250 g."
      },
      {
        question: "Wie viel Gramm Nudeln benötigt man pro Person als Hauptgericht?",
        answer: "Als Hauptgericht rechnen Sie mit 100 bis 125 g ungekochten Nudeln pro erwachsener Person (ca. 230 bis 290 g gekocht). Bei großem Hunger oder Sportlern sind 150 g trocken üblich; als Beilage oder Vorspeise genügen 60 bis 80 g."
      },
      {
        question: "Wie viele frische Nudeln rechnet man pro Person?",
        answer: `Frische Pasta enthält bereits Wasser und quillt weniger auf. Der Rechner setzt deshalb für ein Hauptgericht ${PASTA_PORTIONS_G.fresh.mainDish} g ungekochte frische Pasta pro Person an (ca. ${pastaCookedG(PASTA_PORTIONS_G.fresh.mainDish, PASTA_FACTORS.fresh)} g gekocht) und ${PASTA_PORTIONS_G.fresh.sideDish} g als Beilage. Das sind Richtwerte – im Rechner können Sie einen eigenen Wert pro Person eintragen.`
      },
      {
        question: "Gilt der Umrechnungsfaktor auch für Vollkorn- oder glutenfreie Nudeln?",
        answer: "Die voreingestellten Faktoren gelten für Nudeln aus Hartweizengrieß. Für Vollkornnudeln, Nudeln aus Linsen oder Kichererbsen und glutenfreie Teigwaren gibt es keinen einheitlichen Wert. Wiegen Sie eine Portion einmal vor und nach dem Kochen ab, teilen Sie das gekochte durch das trockene Gewicht und tragen Sie das Ergebnis als eigenen Quellfaktor ein."
      }
    ],
    relatedSlugs: ['portionsrechner', 'wasser-reis-verhaeltnis-rechner', 'kalorien-rezept-rechner'],
    trustMeta: {
      lastReviewed: '2026-10-25',
      sourceName: 'Küchenfachliche Richtwerte für Hartweizen- und Frischteigwaren',
      methodology: 'Quellfaktoren nach Stärkeverkleisterung und 10-100-1000-Wasserfaustregel',
    },
  },
  {
    id: "sauerteig-anstellgut-rechner",
    slug: "sauerteig-anstellgut-rechner",
    name: "Sauerteig-Rechner (Anstellgut füttern & Sauerteigführung 1:1:1)",
    shortName: "Sauerteig-Rechner",
    category: "kochen-backen",
    subcategory: "Backzutaten",
    metaTitle: 'Sauerteig Rechner – Anstellgut füttern',
    metaDescription: 'Berechnen Sie die exakten Mehl- und Wassermengen zur Sauerteig-Führung nach gewünschter Sauerteigmenge und Fütterungsverhältnis (1:1:1, 1:2:2 oder 1:5:5).',
    h1: 'Sauerteig Rechner – Anstellgut füttern & Sauerteigmenge berechnen',
    shortDescription: 'Berechnet Mehl, Wasser und Anstellgut zur Sauerteig-Herstellung.',
    searchKeywords: ["sauerteig rechner anstellgut fuettern","sauerteig fuehrung verhaeltnis 1 zu 1 zu 1","roggensauerteig weizensauerteig menge mehl wasser","anstellgut auffrischen gramm rechner"],
    inputs: [
          {
                "id": "desiredSourdoughG",
                "label": "Benötigte Sauerteigmenge laut Rezept",
                "type": "number",
                "defaultValue": 200,
                "min": 20,
                "max": 2000,
                "step": 10,
                "unit": "g Sauerteig"
          },
          {
                "id": "feedingRatio",
                "label": "Fütterungs-Verhältnis (Anstellgut : Mehl : Wasser)",
                "type": "select",
                "defaultValue": "1_1_1",
                "options": [
                      {
                            "value": "1_1_1",
                            "label": "1 : 1 : 1 (Klassisch – schnelle Reife in ca. 4-6 Stunden)"
                      },
                      {
                            "value": "1_2_2",
                            "label": "1 : 2 : 2 (Mittlere Reife in ca. 6-8 Stunden)"
                      },
                      {
                            "value": "1_5_5",
                            "label": "1 : 5 : 5 (Sehr milde Führung über Nacht / ca. 10-12 Stunden)"
                      }
                ]
          },
          {
                "id": "reserveG",
                "label": "Zusätzliche Reserve für nächstes Anstellgut",
                "type": "number",
                "defaultValue": 30,
                "min": 10,
                "max": 100,
                "step": 5,
                "unit": "g Reserve"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const targetG = inputs.desiredSourdoughG !== undefined && inputs.desiredSourdoughG !== '' ? Math.max(0, Number(inputs.desiredSourdoughG)) : 200;
      const reserveG = inputs.reserveG !== undefined && inputs.reserveG !== '' ? Math.max(0, Number(inputs.reserveG)) : 30;
      const totalToProduceG = targetG + reserveG;
      
      let ratioParts = 3; // 1:1:1
      let starterPart = 1;
      let flourPart = 1;
      let waterPart = 1;
      
      if (inputs.feedingRatio === '1_2_2') {
        starterPart = 1;
        flourPart = 2;
        waterPart = 2;
        ratioParts = 5;
      } else if (inputs.feedingRatio === '1_5_5') {
        starterPart = 1;
        flourPart = 5;
        waterPart = 5;
        ratioParts = 11;
      }
      
      const onePartG = totalToProduceG / ratioParts;
      const starterG = Math.round(onePartG * starterPart);
      const flourG = Math.round(onePartG * flourPart);
      const waterG = Math.round(onePartG * waterPart);
      const actualTotal = starterG + flourG + waterG;
      
      return {
        primary: { id: 'starter', label: 'Benötigtes Anstellgut (Starter)', value: starterG, formattedValue: starterG + ' g Anstellgut', highlight: true },
        secondary: [
          { id: 'flour', label: 'Mehl (Roggen- oder Weizenvollkorn)', value: flourG, formattedValue: flourG + ' g Mehl', highlight: true },
          { id: 'water', label: 'Handwarmes Wasser (ca. 30-35 °C)', value: waterG, formattedValue: waterG + ' g (ml) Wasser', highlight: true },
          { id: 'totalProduced', label: 'Ergibt aktiven Sauerteig', value: actualTotal, formattedValue: actualTotal + ' g (' + targetG + ' g fürs Brot + ' + reserveG + ' g Reserve)' },
        ],
        summaryText: 'Mischen Sie ' + starterG + ' g Anstellgut mit ' + flourG + ' g Mehl und ' + waterG + ' g handwarmem Wasser. Ergibt ' + actualTotal + ' g reifen Sauerteig (' + targetG + ' g fürs Rezept, ' + reserveG + ' g zurück ins Glas als Reserve).',
      };
    },
    formula: "Teile = Anstellgut + Mehl + Wasser; Einzelgewicht = Gesamtmenge / Summe der Teile",
    formulaExplanation: "Die Sauerteig-Hydratation beträgt bei Standardführung (1:1:1) exakt 100 % (TA 200), da Mehl und Wasser zu gleichen Teilen zugegeben werden.",
    workedExample: {
          "title": "Beispiel: 200 g Sauerteig fürs Brot + 30 g Reserve nach 1:1:1",
          "inputValues": [
                {
                      "label": "Zielmenge",
                      "value": "230 g gesamt"
                },
                {
                      "label": "Verhältnis",
                      "value": "1:1:1 (3 Teile)"
                }
          ],
          "steps": [
                "1 Teil = 230 g / 3 ≈ 77 g",
                "77 g Anstellgut + 77 g Mehl + 77 g Wasser = 231 g Sauerteig"
          ],
          "result": "je 77 g Anstellgut, Mehl und Wasser"
    },
    content: {
      intro: 'Dieser Sauerteigrechner berechnet eine einstufige Sauerteigführung: wie viel Anstellgut, Mehl und Wasser Sie mischen, damit genau die Sauerteigmenge aus dem Rezept plus eine Reserve für das nächste Anstellgut entsteht.',
      details: 'Formel: Sauerteig-Hydratation = (Wasser / Mehl) · 100. Standard-Sauerteig wird meist mit TA 200 (100 % Hydratation, 1:1 Mehl zu Wasser) geführt. Der Sauerteiganteil am Gesamtrezept liegt üblicherweise bei 15 bis 35 Prozent des Gesamtmehls.',
    },
    faqs: [
      { question: 'Wie oft muss man Anstellgut im Kühlschrank füttern?', answer: 'Ein gesundes Anstellgut sollte mindestens alle 7 bis 10 Tage mit gleichen Teilen Mehl und lauwarmem Wasser (z. B. 50 g Mehl + 50 g Wasser auf 10–20 g Anstellgut) aufgefrischt werden.' },
      { question: 'Woran erkennt man, dass der Sauerteig backreif ist?', answer: 'Er hat sein Volumen verdoppelt, riecht angenehm fruchtig-säuerlich und schwimmt beim Wassertest oben auf der Wasseroberfläche (Float-Test).' },
    ],
    relatedSlugs: ['brot-backen-baeckermass-rechner', 'pizza-teig-rechner', 'hefe-umrechner'],
  },
  {
    id: "marmelade-geliermittel-rechner",
    slug: "marmelade-geliermittel-rechner",
    name: "Marmeladen- & Gelierzucker-Rechner (1:1, 2:1 & 3:1 Gelierzucker)",
    shortName: "Marmelade-Rechner",
    category: "kochen-backen",
    subcategory: "Einkochen & Haltbarkeit",
    metaTitle: 'Gelierzucker-Rechner: 1:1, 2:1 & 3:1 für Marmelade',
    metaDescription: 'Fruchtmenge eingeben und Gelierzucker für 1:1, 2:1 oder 3:1 berechnen – mit Zitronensaft, ungefährer Marmeladenmenge und Anzahl der Gläser.',
    h1: 'Gelierzucker für Marmelade berechnen',
    shortDescription: 'Geben Sie das Gewicht der vorbereiteten Früchte ein und wählen Sie das Verhältnis Ihrer Gelierzucker-Packung (1:1, 2:1 oder 3:1). Der Rechner zeigt die benötigte Menge Gelierzucker sowie Zitronensaft, ungefähre Marmeladenmenge und Gläseranzahl.',
    searchKeywords: ["marmelade rechner gelierzucker 1 zu 1 2 zu 1 3 zu 1","wieviel gelierzucker fuer 1 kg erdbeeren","marmeladenglaeser anzahl berechnen","gelierprobe zitronensaeure marmelade","gelierzucker rechner","gelierzucker verhältnis"],
    inputs: [
          {
                "id": "fruitGrams",
                "label": "Vorbereitete Früchte (geputzt & entsteint)",
                "type": "number",
                "defaultValue": 1000,
                "min": 100,
                "max": 20000,
                "step": 50,
                "unit": "g Früchte"
          },
          {
                "id": "sugarType",
                "label": "Gelierzucker-Verhältnis",
                "type": "select",
                "defaultValue": "2_1",
                "options": [
                      {
                            "value": "2_1",
                            "label": "Gelierzucker 2:1 (fruchtig-süß – 500 g Gelierzucker auf 1.000 g Frucht)"
                      },
                      {
                            "value": "3_1",
                            "label": "Gelierzucker 3:1 (sehr fruchtig, weniger süß – ca. 333 g Gelierzucker auf 1.000 g Frucht)"
                      },
                      {
                            "value": "1_1",
                            "label": "Gelierzucker 1:1 (klassisch süß – 1.000 g Gelierzucker auf 1.000 g Frucht)"
                      }
                ]
          },
          {
                "id": "jarSizeMl",
                "label": "Fassungsvermögen der Marmeladengläser",
                "type": "select",
                "defaultValue": "250",
                "options": [
                      {
                            "value": "200",
                            "label": "Kleine Gläser (200 ml)"
                      },
                      {
                            "value": "250",
                            "label": "Standardgläser (250 ml)"
                      },
                      {
                            "value": "350",
                            "label": "Große Gläser (350 ml)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const fruitG = Number(inputs.fruitGrams) || 0;
      const sugarType = inputs.sugarType;
      
      // Frucht : Gelierzucker (Standard 2:1)
      const sugarG = jamSugarG(fruitG, sugarType);
      const lemonJuiceMl = Math.round((fruitG / 1000) * 20); // 1-2 EL je kg
      // Gesamtmasse vor Kochverlust:
      const rawTotalG = fruitG + sugarG;
      // Kochverlust durch Verdampfen ca. 8-10 %:
      const finalJamG = Math.round(rawTotalG * 0.92);
      
      const jarMl = Number(inputs.jarSizeMl) || 250;
      // Dichte Marmelade ca. 1.25 g/ml (Zucker erhöht Dichte)
      const jamVolumeMl = finalJamG / 1.25;
      const jarsCount = Math.ceil(jamVolumeMl / jarMl);
      
      return {
        primary: { id: 'sugarAmount', label: 'Benötigter Gelierzucker (' + (String(sugarType || '2_1').replace('_', ':')) + ')', value: sugarG, formattedValue: sugarG + ' g Gelierzucker', highlight: true },
        secondary: [
          { id: 'jars', label: 'Benötigte Schraubgläser (à ' + jarMl + ' ml)', value: jarsCount, formattedValue: jarsCount + ' Gläser' },
          { id: 'lemon', label: 'Zitronensaft / Zitronensäure', value: lemonJuiceMl, formattedValue: 'ca. ' + lemonJuiceMl + ' ml (1-2 EL)' },
          { id: 'yield', label: 'Fertige Marmeladenmenge ca.', value: finalJamG, formattedValue: formatMeasure(finalJamG, 0) + ' g' },
        ],
        summaryText: 'Für ' + fruitG + ' g Früchte benötigen Sie ' + sugarG + ' g Gelierzucker ' + (String(sugarType || '2_1').replace('_', ':')) + ' und ca. ' + lemonJuiceMl + ' ml Zitronensaft. Ergibt rund ' + jarsCount + ' Gläser à ' + jarMl + ' ml.',
      };
    },
    formula: "1:1 Gelierzucker = Fruchtgewicht; 2:1 Gelierzucker = Fruchtgewicht / 2; 3:1 Gelierzucker = Fruchtgewicht / 3; Gläser = (Gesamtmasse / 1,25) / Glasvolumen",
    formulaExplanation: "Gelierzucker 2:1 und 3:1 enthält zusätzlich pflanzliches Pektin (aus Äpfeln oder Zitrusfrüchten) und Zitronensäure, damit die Marmelade trotz geringerem Zuckergehalt zuverlässig geliert.",
    workedExample: {
          "title": "Beispiel: 1.500 g Erdbeeren mit 2:1 Gelierzucker",
          "inputValues": [
                {
                      "label": "Früchte",
                      "value": "1.500 g"
                },
                {
                      "label": "Zucker",
                      "value": "2:1"
                }
          ],
          "steps": [
                "Gelierzucker = 1.500 / 2 = 750 g Zucker",
                "Marmelade ca. 2.070 g -> ca. 7 Gläser à 250 ml"
          ],
          "result": "750 g Gelierzucker (7 Gläser)"
    },
    quickReference: [
      {
        title: 'Gelierzucker-Verhältnis verstehen',
        content: buildJamRatioReference(),
      },
    ],
    content: {
      intro: 'Dieser Einkochrechner kalkuliert die Frucht- und Zuckermengen für Konfitüren und Gelees bei 1:1, 2:1 oder 3:1 Gelierzucker.',
      details: 'Beim 2:1-Gelierzucker kommen auf 1.000 g vorbereitete Früchte exakt 500 g Gelierzucker. 3:1 verwendet nur 333 g Gelierzucker auf 1 kg Frucht (fruchtiger, aber kürzere Haltbarkeit nach dem Öffnen).',
    },
    faqs: [
      { question: 'Warum benötigt man Zitronensaft beim Marmeladekochen?', answer: 'Pektin benötigt ein saures Milieu (pH-Wert ca. 3,0 bis 3,3), um sein stabiles Geliermolekülgitter auszubilden; zudem intensiviert Säure die Fruchtfarben.' },
      { question: 'Wie funktioniert die Gelierprobe?', answer: 'Geben Sie nach 4 Minuten Kochen einen Teelöffel heiße Marmelade auf einen eiskalten Teller: Wird die Masse innerhalb von 1 bis 2 Minuten fest, ist die Konfitüre fertig.' },
    ],
    relatedSlugs: ['kuehlschrank-haltbarkeit-rechner', 'portionsrechner', 'zucker-ersatz-rechner'],
    trustMeta: {
      lastReviewed: '2026-10-25',
      methodology: 'Gelierzucker = Fruchtgewicht ÷ erste Zahl des Verhältnisses (1:1, 2:1, 3:1); Mengen auf ganze Gramm gerundet.',
      assumptions: [
        'Zitronensaft: ca. 20 ml je 1.000 g Früchte (1–2 EL).',
        'Fertige Marmeladenmenge: Frucht + Gelierzucker abzüglich ca. 8 % Verdampfung beim Kochen.',
        'Gläseranzahl: Marmeladendichte ca. 1,25 g/ml, auf volle Gläser aufgerundet.',
      ],
      limitations: [
        'Zusammensetzung und Kochzeit unterscheiden sich je nach Gelierzucker-Produkt – die Packungsanleitung hat Vorrang.',
      ],
    },
  },
  {
    id: "kaffee-wasser-verhaeltnis-rechner",
    slug: "kaffee-wasser-verhaeltnis-rechner",
    name: "Kaffee-Rechner (Kaffeemehl nach Tassenanzahl & Brühverhältnis)",
    shortName: "Kaffee-Rechner",
    category: "kochen-backen",
    subcategory: "Getränke",
    metaTitle: 'Kaffee-Rechner: Kaffeepulver pro Tasse in Gramm',
    metaDescription: 'Berechnen Sie Kaffeemehl in Gramm für Filterkaffee: 55, 60 oder 65 g Kaffee auf 1 Liter Wasser, je nach Tassenzahl, Tassengröße und gewünschter Stärke.',
    h1: 'Kaffee Rechner – Wie viel Kaffeepulver brauche ich pro Tasse?',
    shortDescription: 'Berechnet Kaffeemehl in Gramm nach Tassenanzahl und Brühmethode.',
    searchKeywords: ["kaffee rechner kaffeemehl gramm pro tasse","golden cup ratio sca gramm kaffee pro liter","french press kaffee menge berechnen","filterkaffee wieviel kaffeepulver pro tasse"],
    inputs: [
          {
                "id": "cupsCount",
                "label": "Anzahl Kaffeetassen",
                "type": "number",
                "defaultValue": 4,
                "min": 1,
                "max": 30,
                "step": 1,
                "unit": "Tassen"
          },
          {
                "id": "cupSizeMl",
                "label": "Tassengröße",
                "type": "select",
                "defaultValue": "150",
                "options": [
                      {
                            "value": "125",
                            "label": "Kleine Kaffeetasse (125 ml – Kaffeemaschinen-Norm)"
                      },
                      {
                            "value": "150",
                            "label": "Standard Kaffeetasse (150 ml)"
                      },
                      {
                            "value": "250",
                            "label": "Großer Kaffeebecher / Mug (250 ml)"
                      }
                ]
          },
          {
                "id": "strength",
                "label": "Gewünschte Kaffeestärke (Brew Ratio)",
                "type": "select",
                "defaultValue": "standard",
                "options": [
                      {
                            "value": "mild",
                            "label": "Mild / SCA-Bezugswert (55 g Kaffee / 1.000 ml Wasser – Verhältnis ca. 1:18)"
                      },
                      {
                            "value": "standard",
                            "label": "Ausgewogen (60 g / 1.000 ml – Verhältnis 1:16,7)"
                      },
                      {
                            "value": "strong",
                            "label": "Kräftig (ca. 65 g Kaffee / 1.000 ml – Verhältnis 1:15)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const cups = Number(inputs.cupsCount) || 1;
      const cupMl = Number(inputs.cupSizeMl) || 150;
      const totalWaterMl = cups * cupMl;
      
      let ratioGPerLiter = 60; // Standard des Rechners; SCA-Bezugswert ist 55 g je kg Wasser (Option "mild")
      if (inputs.strength === 'mild') ratioGPerLiter = 55;
      else if (inputs.strength === 'strong') ratioGPerLiter = 65;
      
      const coffeeGrams = (totalWaterMl / 1000) * ratioGPerLiter;
      const spoonsCount = Math.round((coffeeGrams / 7) * 10) / 10; // Kaffeelot / gehäufter EL ca. 7g
      
      return {
        primary: { id: 'coffeeG', label: 'Benötigtes Kaffeemehl', value: coffeeGrams, formattedValue: formatMeasure(coffeeGrams, 1) + ' g', highlight: true },
        secondary: [
          { id: 'waterMl', label: 'Gesamte Wassermenge', value: totalWaterMl, formattedValue: formatMeasure(totalWaterMl, 0) + ' ml (' + formatMeasure(totalWaterMl / 1000, 2) + ' Liter)' },
          { id: 'coffeeSpoons', label: 'Kaffeelote / gehäufte EL (ca. 7g)', value: spoonsCount, formattedValue: 'ca. ' + formatMeasure(spoonsCount, 1) + ' Lote' },
          { id: 'waterTemp', label: 'Optimale Wassertemperatur', value: 94, formattedValue: '92 °C bis 96 °C (nicht kochend!)' },
        ],
        summaryText: 'Für ' + cups + ' Tassen Kaffee (' + formatMeasure(totalWaterMl, 0) + ' ml Wasser) benötigen Sie exakt ' + formatMeasure(coffeeGrams, 1) + ' g frisch gemahlenes Kaffeemehl (ca. ' + formatMeasure(spoonsCount, 1) + ' Kaffeelote).',
      };
    },
    formula: "Kaffeemehl (g) = (Wassermenge in ml / 1.000) × Brühverhältnis (55 bis 65 g/l)",
    formulaExplanation: "Die Specialty Coffee Association (SCA) arbeitet in ihrem Brühstandard mit 55 Gramm Kaffee je Kilogramm Wasser; als Ziel gilt eine Extraktion von 18 % bis 22 % der löslichen Bestandteile. Viele mögen Filterkaffee etwas kräftiger, deshalb rechnet die Standardeinstellung mit 60 g je Liter.",
    workedExample: {
          "title": "Beispiel: 4 Standard-Tassen (à 150 ml = 600 ml Wasser) mit 60 g je Liter",
          "inputValues": [
                {
                      "label": "Tassen",
                      "value": "4 (600 ml)"
                },
                {
                      "label": "Stärke",
                      "value": "Golden Cup (60 g/l)"
                }
          ],
          "steps": [
                "Kaffee = 0,6 Liter × 60 g/l = 36 g Kaffeemehl",
                "Entspricht ca. 5 Kaffeeloten"
          ],
          "result": "36,0 g Kaffeemehl"
    },
    content: {
      intro: 'Das Brühverhältnis (Brew Ratio) legt fest, wie viel Kaffeemehl auf eine bestimmte Wassermenge kommt. Dieser Rechner multipliziert Ihre Wassermenge mit 55, 60 oder 65 g Kaffee je Liter.',
      details: 'Die SCA nennt 55 g Kaffee je Kilogramm Wasser als Bezugswert (ca. 1:18); die Standardeinstellung dieses Rechners liegt mit 60 g je Liter (1:16,7) etwas kräftiger. Für Espresso in der Siebträgermaschine gilt ein Brühverhältnis von 1:2 bis 1:2,5 (z. B. 18 g Kaffeemehl ergeben 36 g flüssigen Espresso in 25–30 Sekunden).',
    },
    faqs: [
      { question: 'Welche Wassertemperatur ist für Filterkaffee optimal?', answer: 'Zwischen 92 °C und 96 °C; kochendes Wasser (100 °C) verbrennt Kaffeebestandteile und löst bittere Gerbstoffe, zu kaltes Wasser (< 90 °C) führt zu säuerlichem, unterextrahiertem Kaffee.' },
      { question: 'Warum wiegt man Kaffee in Gramm statt Esslöffeln?', answer: 'Weil verschiedene Röstungen (helle vs. dunkle Röstung) und Bohnengrößen stark unterschiedliche Schüttdichten aufweisen.' },
    ],
    relatedSlugs: ['tee-ziehzeit-temperatur-rechner', 'essloeffel-teeloeffel-gramm-rechner', 'portionsrechner', 'cocktail-alkoholgehalt-rechner'],
  },
  {
    id: "cocktail-alkoholgehalt-rechner",
    slug: "cocktail-alkoholgehalt-rechner",
    name: "Cocktail-Alkoholgehalt-Rechner (Vol.-% & Gramm reiner Alkohol)",
    shortName: "Cocktail-Rechner",
    category: "kochen-backen",
    subcategory: "Getränke",
    metaTitle: 'Cocktail Alkoholgehalt Rechner – Vol.-%',
    metaDescription: 'Berechnen Sie den exakten Alkoholgehalt (Vol.-% und Gramm reiner Alkohol) von Cocktails und Longdrinks nach Spirituosen (Gin, Wodka, Rum), Likören und Mixern.',
    h1: 'Cocktail Rechner – Wie stark ist mein Drink wirklich?',
    shortDescription: 'Berechnet den Alkoholgehalt in Vol.-% und Gramm für Cocktails.',
    searchKeywords: ["cocktail alkoholgehalt rechner vol prozent","wieviel alkohol hat ein gin tonic aperol spritz","cocktail reine gramm alkohol berechnen","schmelzwasser eiswuerfel cocktail verduennung"],
    inputs: [
          {
                "id": "spiritMl",
                "label": "Basis-Spirituose (z. B. Gin, Wodka, Rum 40 Vol.-%)",
                "type": "number",
                "defaultValue": 50,
                "min": 0,
                "max": 250,
                "step": 5,
                "unit": "ml"
          },
          {
                "id": "spiritVolPct",
                "label": "Alkoholgehalt Spirituose",
                "type": "number",
                "defaultValue": 40,
                "min": 15,
                "max": 80,
                "step": 0.5,
                "unit": "Vol.-%"
          },
          {
                "id": "liqueurMl",
                "label": "Likör / Wermut (z. B. Aperol, Triple Sec 15-20 Vol.-%)",
                "type": "number",
                "defaultValue": 0,
                "min": 0,
                "max": 150,
                "step": 5,
                "unit": "ml"
          },
          {
                "id": "liqueurVolPct",
                "label": "Alkoholgehalt Likör",
                "type": "number",
                "defaultValue": 20,
                "min": 10,
                "max": 50,
                "step": 0.5,
                "unit": "Vol.-%"
          },
          {
                "id": "fillerMl",
                "label": "Alkoholfreier Filler (Tonic, Cola, Saft, Soda)",
                "type": "number",
                "defaultValue": 150,
                "min": 0,
                "max": 500,
                "step": 10,
                "unit": "ml"
          },
          {
                "id": "iceMeltMl",
                "label": "Schmelzwasser durch Eiswürfel ca.",
                "type": "number",
                "defaultValue": 30,
                "min": 0,
                "max": 100,
                "step": 5,
                "unit": "ml"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const sMl = inputs.spiritMl !== undefined && inputs.spiritMl !== '' ? Math.max(0, Number(inputs.spiritMl)) : 50;
      const sVol = inputs.spiritVolPct !== undefined && inputs.spiritVolPct !== '' ? Math.max(0, Number(inputs.spiritVolPct)) : 40;
      const lMl = inputs.liqueurMl !== undefined && inputs.liqueurMl !== '' ? Math.max(0, Number(inputs.liqueurMl)) : 0;
      const lVol = inputs.liqueurVolPct !== undefined && inputs.liqueurVolPct !== '' ? Math.max(0, Number(inputs.liqueurVolPct)) : 20;
      const fMl = inputs.fillerMl !== undefined && inputs.fillerMl !== '' ? Math.max(0, Number(inputs.fillerMl)) : 150;
      const iceMl = inputs.iceMeltMl !== undefined && inputs.iceMeltMl !== '' ? Math.max(0, Number(inputs.iceMeltMl)) : 30;
      
      const pureEthanolMl = (sMl * (sVol / 100)) + (lMl * (lVol / 100));
      const totalDrinkVolumeMl = sMl + lMl + fMl + iceMl;
      
      const volPercentFinal = totalDrinkVolumeMl > 0 ? (pureEthanolMl / totalDrinkVolumeMl) * 100 : 0;
      const pureGrams = pureEthanolMl * 0.789;
      
      // Vergleich mit Bier (0.33l 5% = ca. 13g) oder Wein (0.2l 12% = ca. 19g)
      const beerBottles = pureGrams / 13.0;
      
      return {
        primary: { id: 'finalVol', label: 'Alkoholgehalt des fertigen Drinks', value: volPercentFinal, formattedValue: formatMeasure(volPercentFinal, 1) + ' Vol.-%', highlight: true },
        secondary: [
          { id: 'pureAlcohol', label: 'Reiner Alkohol im Glas', value: pureGrams, formattedValue: formatMeasure(pureGrams, 1) + ' g Ethanol' },
          { id: 'drinkSize', label: 'Gesamtvolumen des Drinks', value: totalDrinkVolumeMl, formattedValue: totalDrinkVolumeMl + ' ml' },
          { id: 'beerEquiv', label: 'Entspricht etwa Bier (0,33l Flaschen)', value: beerBottles, formattedValue: 'ca. ' + formatMeasure(beerBottles, 1) + ' Flaschen Bier' },
        ],
        summaryText: 'Ihr Cocktail (Gesamtvolumen ' + totalDrinkVolumeMl + ' ml) hat einen Alkoholgehalt von ca. ' + formatMeasure(volPercentFinal, 1) + ' Vol.-% und enthält ' + formatMeasure(pureGrams, 1) + ' g reinen Alkohol (entspricht ca. ' + formatMeasure(beerBottles, 1) + ' Flaschen Bier).',
      };
    },
    formula: "Vol.-% = (Σ (Menge_i × Vol%_i)) / Gesamtvolumen; Reiner Alkohol (g) = Reines Ethanol (ml) × 0,789",
    formulaExplanation: "Eiswürfel kühlen den Drink nicht nur, sondern verwässern ihn beim Rühren oder Shaken ganz bewusst um ca. 20 bis 40 ml Schmelzwasser, was den Cocktail harmonisch abrundet.",
    workedExample: {
          "title": "Beispiel: Klassischer Gin Tonic (50 ml Gin 40% + 150 ml Tonic + 30 ml Schmelzwasser)",
          "inputValues": [
                {
                      "label": "Gin",
                      "value": "50 ml (40 %)"
                },
                {
                      "label": "Tonic",
                      "value": "150 ml"
                },
                {
                      "label": "Eis",
                      "value": "30 ml Schmelzwasser"
                }
          ],
          "steps": [
                "Ethanol = 50 × 0,40 = 20 ml reines Ethanol",
                "Gesamtvolumen = 50 + 150 + 30 = 230 ml",
                "Vol.-% = (20 / 230) × 100 = 8,7 Vol.-%"
          ],
          "result": "8,7 Vol.-% (15,8 g reiner Alkohol)"
    },
    content: {
      intro: 'Dieser Mischungsrechner ermittelt den resultierenden Gesamt-Alkoholgehalt in Volumenprozent (Vol.-%) und die reine Alkoholmasse eines Cocktails.',
      details: 'Alkoholgehalt = Summe(Menge in ml · Vol.-% / 100) / Gesamtvolumen des Drinks. Durch das Schütteln auf Eis schmilzt Schmelzwasser (ca. 25–35 ml Schmelzwasserverdünnung), was den Alkoholgehalt sensorisch abrundet.',
    },
    faqs: [
      { question: 'Wie viel Alkohol hat ein klassischer Gin Tonic?', answer: '40 ml Gin (40 Vol.-%) gemischt mit 160 ml Tonic Water ergibt ca. 8,0 Vol.-% Alkohol im 200-ml-Glas.' },
      { question: 'Was ist der Unterschied zwischen Shaken und Rühren (Stirring)?', answer: 'Klare Spirituosen-Cocktails (Martini, Manhattan) werden gerührt, um die Textur klar und samtig ohne Trübung zu halten; Cocktails mit Zitrussäften oder Sahne werden kräftig geschüttelt.' },
    ],
    relatedSlugs: ['alkohol-verkochungs-rechner', 'promillerechner', 'portionsrechner', 'kaffee-wasser-verhaeltnis-rechner', 'tee-ziehzeit-temperatur-rechner'],
  },
  {
    id: "salz-lake-poekel-rechner",
    slug: "salz-lake-poekel-rechner",
    name: "Salzlake- & Pökel-Rechner (Lakegehalt in % & Nasspökeln)",
    shortName: "Salzlake-Rechner",
    category: "kochen-backen",
    subcategory: "Einkochen & Haltbarkeit",
    metaTitle: 'Salzlake Rechner – Salzgehalt für Räuchern & Pökeln',
    metaDescription: 'Berechnen Sie die exakte Salzmenge in Gramm nach Wasservolumen und Lakekonzentration (z. B. 4 % bis 10 % Salzlake) für Pökeln und Fermentieren.',
    h1: 'Salzlake Rechner – Exakte Salzmenge für Lake & Fermentation',
    shortDescription: 'Berechnet Salzmenge nach Wasservolumen und Prozentgehalt der Lake.',
    searchKeywords: ["salzlake rechner gramm salz pro liter wasser","poekellake prozent berechnen schinken","forelle raeuchern salzlake 5 bis 7 prozent","gemuese fermentieren salzgehalt 2 prozent"],
    inputs: [
          {
                "id": "waterLiters",
                "label": "Wassermenge",
                "type": "number",
                "defaultValue": 3,
                "min": 0.5,
                "max": 50,
                "step": 0.5,
                "unit": "Liter"
          },
          {
                "id": "purpose",
                "label": "Verwendungszweck & Konzentration",
                "type": "select",
                "defaultValue": "fishSmoke",
                "options": [
                      {
                            "value": "ferment",
                            "label": "Gemüse fermentieren (Sauerkraut, Kimchi – Rechner: 2 %)"
                      },
                      {
                            "value": "brinePoultry",
                            "label": "Wet Brining Geflügel / Grillfleisch (Rechner: 5 %)"
                      },
                      {
                            "value": "fishSmoke",
                            "label": "Forelle / Fisch räuchern (Rechner: 6 %)"
                      },
                      {
                            "value": "fishQuick",
                            "label": "Fisch Schnell-Lake (Rechner: 10 %)"
                      },
                      {
                            "value": "porkCure",
                            "label": "Schinken / Kasseler nasspökeln (Rechner: 12 %)"
                      },
                      {
                            "value": "custom",
                            "label": "Eigene Konzentration eingeben"
                      }
                ]
          },
          {
                "id": "customPercent",
                "label": "Exakte Salzkonzentration (in %)",
                "type": "number",
                "defaultValue": 6,
                "min": 0.5,
                "max": 25,
                "step": 0.5,
                "unit": "%",
                dependsOn: { field: "purpose", value: "custom" }
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const waterL = inputs.waterLiters !== undefined && inputs.waterLiters !== '' ? Math.max(0, Number(inputs.waterLiters)) : 1;
      // Voreinstellungen je Verwendungszweck; nur "custom" nutzt das Eingabefeld (früher wurde der Zweck ignoriert)
      const PRESET_PCT: Record<string, number> = { ferment: 2, brinePoultry: 5, fishSmoke: 6, fishQuick: 10, porkCure: 12 };
      const purpose = inputs.purpose || 'custom';
      const customPct = inputs.customPercent !== undefined && inputs.customPercent !== '' ? Math.max(0, Number(inputs.customPercent)) : 6.0;
      const pct = PRESET_PCT[purpose] !== undefined ? PRESET_PCT[purpose] : customPct;
      
      // Nach Definition der Massenprozent-Lake:
      // Salz (g) = (Wassermenge in g * Prozent) / (100 - Prozent)
      // bzw. in der Küchenpraxis oft: Gramm Salz = Wasser (ml) * (Prozent / 100)
      const waterG = waterL * 1000;
      const saltGrams = Math.round(waterG * (pct / 100));
      const totalLakeWeightG = waterG + saltGrams;
      const spoonsCount = Math.round((saltGrams / 18) * 10) / 10; // ca. 18g je gestr. EL
      
      return {
        primary: { id: 'saltAmount', label: 'Benötigte Salzmenge', value: saltGrams, formattedValue: formatMeasure(saltGrams, 0) + ' g Salz', highlight: true },
        secondary: [
          { id: 'waterAmount', label: 'Wasser', value: waterL, formattedValue: formatMeasure(waterL, 2) + ' Liter (' + formatMeasure(waterG, 0) + ' g)' },
          { id: 'spoons', label: 'Entspricht Esslöffeln Salz', value: spoonsCount, formattedValue: 'ca. ' + formatMeasure(spoonsCount, 1) + ' gestr. EL' },
          { id: 'densityHint', label: 'Gesamtmasse der Salzlake', value: totalLakeWeightG, formattedValue: formatMeasure(totalLakeWeightG / 1000, 2) + ' kg' },
          { id: 'usedPct', label: 'Gerechnete Konzentration (Salz je Wasser)', value: pct, formattedValue: formatMeasure(pct, 1) + ' %' },
        ],
        summaryText: 'Für ' + formatMeasure(waterL, 2) + ' Liter Wasser bei ' + formatMeasure(pct, 1) + ' % Salz (bezogen auf das Wasser) benötigen Sie ' + formatMeasure(saltGrams, 0) + ' g Salz (ca. ' + formatMeasure(spoonsCount, 1) + ' Esslöffel).',
      };
    },
    formula: "Salz (g) = Wasservolumen (ml) × (Konzentration % / 100)",
    formulaExplanation: "Für eine 6%-ige Lake lösen Sie 60 Gramm Salz in 1 Liter Wasser auf. Wählen Sie einen Verwendungszweck, rechnet der Rechner mit dessen Voreinstellung; mit „Eigene Konzentration“ geben Sie den Prozentwert selbst ein.",
    workedExample: {
          "title": "Beispiel: 3 Liter 6%-ige Salzlake zum Forellenräuchern",
          "inputValues": [
                {
                      "label": "Wasser",
                      "value": "3 Liter"
                },
                {
                      "label": "Lake",
                      "value": "6 %"
                }
          ],
          "steps": [
                "Salz = 3.000 ml × 0,06 = 180 g Salz",
                "Forellen ca. 10 bis 12 Stunden vollständig bedeckt in die kühle Lake einlegen"
          ],
          "result": "180 g Salz (ca. 10 Esslöffel)"
    },
    content: {
      intro: 'Dieser Salzlake-Rechner ermittelt die Salzmenge in Gramm für eine Lake mit einer bestimmten Prozentangabe, etwa zum Fermentieren von Gemüse, zum Einlegen von Fisch vor dem Räuchern oder zum Nasspökeln.',
      details: 'Der Rechner bezieht die Prozentangabe auf das Wasser: Salz (g) = Wasser (g) × Prozent / 100. Wer die Prozentangabe auf die fertige Lake (Wasser + Salz) bezieht, braucht etwas mehr Salz. Zum Pökeln wird Nitritpökelsalz verwendet, also Kochsalz mit einem kleinen Anteil Natriumnitrit; maßgeblich für Menge und Pökeldauer ist die Anleitung auf der Packung.',
    },
    faqs: [
      { question: 'Wie lange muss Fleisch in der Lake reifen?', answer: 'Viele Pökelanleitungen nennen als Faustregel etwa einen Tag je Zentimeter Fleischdicke an der dicksten Stelle; verbindlich ist die Angabe des verwendeten Pökelsalzes. Die Lake mit dem Fleisch steht die ganze Zeit im Kühlschrank; für rohes Fleisch wird meist eine Lagertemperatur von höchstens 4 °C angegeben.' },
      { question: 'Wie viel Salz benötigt man für eine 10-prozentige Pökellake mit 5 Litern Wasser?', answer: 'Der Rechner nimmt 10 % vom Wasser: 5.000 g × 0,10 = 500 g Salz. Soll das Salz 10 % der fertigen Lake ausmachen, sind es 5.000 × 10 / 90 ≈ 556 g (556 g von 5.556 g Lake).' },
    ],
    relatedSlugs: ['fleisch-kerntemperatur-garzeit-rechner', 'kuehlschrank-haltbarkeit-rechner', 'portionsrechner', 'marmelade-geliermittel-rechner'],
  },
  {
    id: "frittieroel-temperatur-rauchpunkt-rechner",
    slug: "frittieroel-temperatur-rauchpunkt-rechner",
    name: "Frittieröl- & Rauchpunkt-Rechner (Öl-Hitzebeständigkeit & Braten)",
    shortName: "Rauchpunkt & Öl",
    category: "kochen-backen",
    subcategory: "Kochen & Garen",
    metaTitle: 'Rauchpunkt Rechner – Speiseöle, Rauchpunkt',
    metaDescription: 'Finden Sie den Rauchpunkt und die maximale Erhitzbarkeit für Rapsöl, Olivenöl, Butterschmalz, Sonnenblumenöl, Kokosöl und Erdnussöl für Braten und Frittieren.',
    h1: 'Rauchpunkt Rechner – Welches Speiseöl eignet sich zum Braten?',
    shortDescription: 'Ermittelt den Rauchpunkt und die Hitzestabilität von Speiseölen.',
    searchKeywords: ["rauchpunkt speiseoele tabelle rechner","welches oel zum scharfen anbraten rapsolivenoel","frittieroel temperatur 175 grad acrylarmid","butterschmalz rauchpunkt grad"],
    inputs: [
          {
                "id": "oilType",
                "label": "Speiseöl / Speisefett",
                "type": "select",
                "defaultValue": "ghee",
                "options": [
                      {
                            "value": "ghee",
                            "label": "Butterschmalz / Ghee (Rauchpunkt ca. 205 °C – Ideal zum Braten)"
                      },
                      {
                            "value": "refinedRapeseed",
                            "label": "Raffiniertes Rapsöl (Rauchpunkt ca. 204 °C – Geschmacksneutral)"
                      },
                      {
                            "value": "virginOlive",
                            "label": "Natives Olivenöl extra (Rauchpunkt ca. 160 bis 180 °C – Sanftes Dünsten)"
                      },
                      {
                            "value": "refinedOlive",
                            "label": "Raffiniertes Olivenöl (Rauchpunkt ca. 210 °C – Mediterranes Braten)"
                      },
                      {
                            "value": "peanut",
                            "label": "Erdnussöl raffiniert (Rauchpunkt ca. 230 °C – Ideal für Wok & Fritteuse)"
                      },
                      {
                            "value": "coconut",
                            "label": "Kokosfett / Kokosöl nativ (Rauchpunkt ca. 185 bis 200 °C)"
                      },
                      {
                            "value": "butter",
                            "label": "Klassische Butter (Rauchpunkt ca. 150 °C – Geringe Hitze)"
                      }
                ]
          },
          {
                "id": "plannedTemp",
                "label": "Geplante Gar- / Pfannentemperatur",
                "type": "number",
                "defaultValue": 180,
                "min": 100,
                "max": 280,
                "step": 5,
                "unit": "°C"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const oil = inputs.oilType || 'refinedRapeseed';
      const planT = inputs.plannedTemp !== undefined && inputs.plannedTemp !== '' ? Math.max(0, Number(inputs.plannedTemp)) : 180;
      
      let smokePoint = 205;
      let suitability = 'Sehr gut geeignet zum scharfen Anbraten';
      
      if (oil === 'refinedRapeseed') { smokePoint = 204; suitability = 'Sehr gutes, hitzestabiles Allround-Öl mit gesunden Omega-3-Fettsäuren.'; }
      else if (oil === 'virginOlive') { smokePoint = 175; suitability = 'Nur für sanftes Braten, Dünsten und Salate geeignet; nicht überhitzen!'; }
      else if (oil === 'refinedOlive') { smokePoint = 210; suitability = 'Hohe Hitzestabilität für mediterrane Fleisch- und Fischgerichte.'; }
      else if (oil === 'peanut') { smokePoint = 230; suitability = 'Extrem hitzebeständig; die erste Wahl für Wok-Gerichte und Frittieren.'; }
      else if (oil === 'coconut') { smokePoint = 190; suitability = 'Gut hitzestabil für asiatische Gerichte und Currys.'; }
      else if (oil === 'butter') { smokePoint = 150; suitability = 'Milcheiweiß verbrennt schnell. Nur für sanftes Anschwitzen auf kleiner Stufe geeignet.'; }
      
      const isSafe = planT <= smokePoint;
      const tempBuffer = smokePoint - planT;
      
      return {
        primary: { id: 'smokePoint', label: 'Rauchpunkt des Fettes', value: smokePoint, formattedValue: smokePoint + ' °C', highlight: true },
        secondary: [
          { id: 'safetyCheck', label: 'Temperatur im sicheren Bereich?', value: isSafe ? 1 : 0, formattedValue: isSafe ? 'Ja (noch ' + tempBuffer + ' °C Sicherheitsabstand)' : 'GEFAHR: Öl raucht und bildet Giftstoffe!' },
          { id: 'suitability', label: 'Kulinarische Empfehlung', value: 0, formattedValue: suitability },
          { id: 'deepFryIdeal', label: 'Ideale Frittiertemperatur', value: 175, formattedValue: '170 °C bis 175 °C (max. 180 °C wegen Acrylamid)' },
        ],
        summaryText: 'Dieses Fett hat einen Rauchpunkt von ' + smokePoint + ' °C. Bei Ihrer Pfannentemperatur von ' + planT + ' °C ist das Fett ' + (isSafe ? 'vollkommen sicher und stabil.' : 'NICHT geeignet! Bitte Hitze reduzieren oder ein hitzestabileres Öl wählen.'),
      };
    },
    formula: "Sicherer Bereich: Pfannentemperatur < Rauchpunkt; Acrylamid-Prävention: Fritteuse max. 175 °C",
    formulaExplanation: "Wird der Rauchpunkt überschritten, zersetzen sich die Fettsäuren und es entsteht giftiges, stechend riechendes Acrolein (Glycerin-Abbauprodukt). Rauch in der Pfanne ist immer ein Warnsignal!",
    workedExample: {
          "title": "Beispiel: Steak scharf anbraten bei 200 °C mit nativem Olivenöl vs. Butterschmalz",
          "inputValues": [
                {
                      "label": "Temperatur",
                      "value": "200 °C"
                }
          ],
          "steps": [
                "Natives Olivenöl raucht bereits ab ca. 175 °C (ungeeignet)",
                "Butterschmalz raucht erst ab 205 °C (perfekt sicher)"
          ],
          "result": "Butterschmalz oder Erdnussöl verwenden"
    },
    content: {
      intro: 'Dieser Frittier-Ratgeber vergleicht die Rauchpunkte verschiedener Speiseöle und Fette und bestimmt die optimale Frittiertemperatur.',
      details: 'Die ideale Frittiertemperatur liegt bei 160 °C bis 175 °C. Oberhalb von 180 °C entsteht bei stärkehaltigen Lebensmitteln (Pommes) gesundheitsschädliches Acrylamid; bei Erreichen des Rauchpunkts zersetzt sich das Öl in giftiges Acrolein.',
    },
    faqs: [
      { question: 'Welche Öle haben den höchsten Rauchpunkt zum Frittieren?', answer: 'Raffiniertes Erdnussöl (ca. 230 °C), raffiniertes Rapsöl (ca. 220 °C) und Kokosfett; kaltgepresste native Öle und Butter eignen sich wegen früher Rauchbildung (< 160 °C) nicht zum Frittieren.' },
      { question: 'Wie erkennt man ohne Thermometer, ob das Frittieröl heiß genug ist?', answer: 'Halten Sie den Stiel eines Holzkochlöffels ins heiße Fett: Steigen sofort gleichmäßige, kleine Bläschen am Holz auf, ist die Temperatur von ca. 170 °C erreicht.' },
    ],
    relatedSlugs: ['backzeit-temperatur-umluft-oberhitze-rechner', 'fleisch-kerntemperatur-garzeit-rechner', 'temperatur-umrechner'],
  },
  {
    id: "fondue-raclette-mengen-rechner",
    slug: "fondue-raclette-mengen-rechner",
    name: "Raclette- & Fondue-Mengen-Rechner (Käse, Fleisch & Beilagen p.P.)",
    shortName: "Raclette & Fondue",
    category: "kochen-backen",
    subcategory: "Kochen & Garen",
    metaTitle: 'Raclette & Fondue Rechner – Käse- & Fleischmengen',
    metaDescription: 'Berechnen Sie die perfekten Mengen für Silvester und Partys: Raclettekäse (200 bis 250 g p.P.), Fleisch, Kartoffeln und Beilagen nach Personenzahl.',
    h1: 'Raclette & Fondue Rechner – Einkaufsmenge für Party & Silvester',
    shortDescription: 'Ermittelt Käse-, Fleisch- und Beilagenmengen pro Person.',
    searchKeywords: ["raclette mengen rechner wieviel kaese pro person 200g","fondue fleischmenge pro person 250g","raclette zutaten einkaufsliste berechnen silvester","kartoffeln baguette pro person raclette"],
    inputs: [
          {
                "id": "adultsCount",
                "label": "Anzahl Erwachsene",
                "type": "number",
                "defaultValue": 6,
                "min": 1,
                "max": 50,
                "step": 1,
                "unit": "Erwachsene"
          },
          {
                "id": "kidsCount",
                "label": "Anzahl Kinder (essen ca. halbe Portion)",
                "type": "number",
                "defaultValue": 2,
                "min": 0,
                "max": 20,
                "step": 1,
                "unit": "Kinder"
          },
          {
                "id": "eventStyle",
                "label": "Menü-Typ",
                "type": "select",
                "defaultValue": "racletteClassic",
                "options": [
                      {
                            "value": "racletteClassic",
                            "label": "Klassisches Raclette (viel Käse ca. 220 g p.P. + Beilagen)"
                      },
                      {
                            "value": "racletteMeat",
                            "label": "Raclette mit Tischgrill (ca. 180 g Käse + 150 g Fleisch p.P.)"
                      },
                      {
                            "value": "meatFondue",
                            "label": "Fleisch-Fondue Fett/Brühe (ca. 250 g Fleisch p.P.)"
                      },
                      {
                            "value": "cheeseFondue",
                            "label": "Schweizer Käsefondue (ca. 220 g Käse + 200 g Brot p.P.)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const adults = Number(inputs.adultsCount) || 1;
      const kids = Number(inputs.kidsCount) || 0;
      const totalEaters = adults + (kids * 0.5);
      const style = inputs.eventStyle;
      
      let cheesePerPersonG = 220;
      let meatPerPersonG = 0;
      let potatoesPerPersonG = 200;
      let breadPerPersonG = 100;
      
      if (style === 'racletteMeat') {
        cheesePerPersonG = 180;
        meatPerPersonG = 150;
        potatoesPerPersonG = 150;
      } else if (style === 'meatFondue') {
        cheesePerPersonG = 0;
        meatPerPersonG = 250;
        potatoesPerPersonG = 150;
        breadPerPersonG = 120;
      } else if (style === 'cheeseFondue') {
        cheesePerPersonG = 220;
        meatPerPersonG = 0;
        potatoesPerPersonG = 100;
        breadPerPersonG = 200; // Weißbrotwürfel
      }
      
      const totalCheeseG = Math.round(totalEaters * cheesePerPersonG);
      const totalMeatG = Math.round(totalEaters * meatPerPersonG);
      const totalPotatoesG = Math.round(totalEaters * potatoesPerPersonG);
      const totalBaguettes = Math.ceil((totalEaters * breadPerPersonG) / 250); // 250g Stange
      
      return {
        primary: { id: 'cheese', label: style === 'meatFondue' ? 'Fleisch Gesamtmenge' : 'Raclette- / Fonduekäse Gesamt', value: style === 'meatFondue' ? totalMeatG : totalCheeseG, formattedValue: formatMeasure(style === 'meatFondue' ? totalMeatG : totalCheeseG, 0) + ' g (' + formatMeasure((style === 'meatFondue' ? totalMeatG : totalCheeseG) / 1000, 2) + ' kg)', highlight: true },
        secondary: [
          { id: 'meat', label: 'Fleisch für Tischgrill / Fondue', value: totalMeatG, formattedValue: totalMeatG > 0 ? formatMeasure(totalMeatG, 0) + ' g (' + formatMeasure(totalMeatG / 1000, 2) + ' kg)' : 'Nicht ausgewählt' },
          { id: 'potatoes', label: 'Pellkartoffeln (Drillinge / festkochend)', value: totalPotatoesG, formattedValue: formatMeasure(totalPotatoesG, 0) + ' g (' + formatMeasure(totalPotatoesG / 1000, 2) + ' kg)' },
          { id: 'baguettes', label: 'Baguette-Stangen (à 250 g)', value: totalBaguettes, formattedValue: totalBaguettes + ' Stange(n)' },
          { id: 'eaters', label: 'Berechnungsgrundlage Esser', value: totalEaters, formattedValue: formatMeasure(totalEaters, 1) + ' Vollportionen' },
        ],
        summaryText: 'Für ' + adults + ' Erwachsene und ' + kids + ' Kinder (' + formatMeasure(totalEaters, 1) + ' Portionen) benötigen Sie ca. ' + (style === 'meatFondue' ? formatMeasure(totalMeatG / 1000, 2) + ' kg Fleisch' : formatMeasure(totalCheeseG / 1000, 2) + ' kg Käse') + ', ' + formatMeasure(totalPotatoesG / 1000, 2) + ' kg Kartoffeln und ' + totalBaguettes + ' Baguettes.',
      };
    },
    formula: "Portionen = Erwachsene + Kinder × 0,5; Menge = Portionen × Menge pro Person des gewählten Menüs; Baguettes = Brotmenge ÷ 250 g (aufgerundet)",
    formulaExplanation: "Der Rechner setzt pro Erwachsenem an: klassisches Raclette 220 g Käse, 200 g Kartoffeln und 100 g Brot; Raclette mit Tischgrill 180 g Käse, 150 g Fleisch, 150 g Kartoffeln und 100 g Brot; Fleischfondue 250 g Fleisch, 150 g Kartoffeln und 120 g Brot; Käsefondue 220 g Käse, 200 g Brot und 100 g Kartoffeln. Kinder zählen als halbe Portion.",
    workedExample: {
          "title": "Beispiel: 6 Erwachsene zum klassischen Raclette-Abend",
          "inputValues": [
                {
                      "label": "Personen",
                      "value": "6 Erwachsene"
                },
                {
                      "label": "Menü",
                      "value": "Klassisches Raclette"
                }
          ],
          "steps": [
                "Käse = 6 × 220 g = 1.320 g Raclettekäse",
                "Kartoffeln = 6 × 200 g = 1.200 g Pellkartoffeln",
                "Brot = 6 × 100 g = 600 g Baguette (ca. 2-3 Stangen)"
          ],
          "result": "ca. 1,3 kg Käse, 1,2 kg Kartoffeln, 3 Baguettes"
    },
    content: {
      intro: 'Dieser Mengenplaner kalkuliert Fleisch-, Käse-, Kartoffel- und Beilagenmengen für gesellige Fondue- und Raclette-Abende ohne Reste oder Engpässe.',
      details: 'Übliche Planungswerte pro erwachsener Person: Käsefondue ca. 200 bis 250 g Käse; Fleischfondue (Chinoise/Fett) ca. 250 bis 300 g Fleisch; Raclette ca. 200 bis 250 g Raclettekäse plus etwa 200 g Kartoffeln. Der Rechner nimmt jeweils einen festen Wert aus diesem Bereich.',
    },
    faqs: [
      { question: 'Welche Käsesorten eignen sich für das klassische Schweizer Fondue Moitié-Moitié?', answer: 'Traditionell zu gleichen Teilen (50/50) reifer Vacherin Fribourgeois AOP und Gruyère AOP, geschmolzen in trockenem Weißwein mit einem Schuss Kirschwasser.' },
      { question: 'Was verhindert, dass Käsefondue gerinnt oder sich Fett absetzt?', answer: 'Ausreichend Säure aus dem Weißwein oder ein Spritzer Zitronensaft sowie ein Teelöffel Speisestärke, die die Emulsion stabil binden.' },
    ],
    relatedSlugs: ['portionsrechner', 'fleisch-kerntemperatur-garzeit-rechner', 'nudeln-rohmaerk-gewicht-rechner'],
  },
  {
    id: "kuehlschrank-haltbarkeit-rechner",
    slug: "kuehlschrank-haltbarkeit-rechner",
    name: "Kühlschrank-Haltbarkeits-Rechner (Lagerdauer geöffneter Lebensmittel)",
    shortName: "Kühlschrank Haltbarkeit",
    category: "kochen-backen",
    subcategory: "Einkochen & Haltbarkeit",
    metaTitle: 'Kühlschrank-Haltbarkeit: Wie lange halten Lebensmittel?',
    metaDescription: 'Finden Sie die empfohlene Kühlschrank-Haltbarkeit in Tagen für Hackfleisch, Geflügel, geöffnete Milch, gekochte Reste, Eier und angebrochene Gläser.',
    h1: 'Kühlschrank Haltbarkeit Rechner – Haltbarkeitsdauer & Lagertipps',
    shortDescription: 'Ermittelt Haltbarkeitstage im Kühlschrank (2-7 °C) und Einfrierzeiten.',
    searchKeywords: ["kuehlschrank haltbarkeit rechner geoffnet tage","hackfleisch wie lange haltbar kuehlschrank 1 tag","gekochte reste wieviele tage im kuehlschrank","haltbarkeit milch geoffnet verbrauchen"],
    inputs: [
          {
                "id": "foodType",
                "label": "Lebensmittelkategorie",
                "type": "select",
                "defaultValue": "cookedLeftovers",
                "options": [
                      {
                            "value": "mincedMeat",
                            "label": "Rohes Hackfleisch / Mett (Sehr leicht verderblich)"
                      },
                      {
                            "value": "rawPoultry",
                            "label": "Rohes Geflügelfleisch (Hähnchen, Pute)"
                      },
                      {
                            "value": "rawBeef",
                            "label": "Rohes Rindfleisch / Braten am Stück"
                      },
                      {
                            "value": "cookedLeftovers",
                            "label": "Gekochte Essensreste (Suppen, Pasta, Auflauf)"
                      },
                      {
                            "value": "openedMilk",
                            "label": "Geöffnete Milch / Pflanzendrink"
                      },
                      {
                            "value": "openedJam",
                            "label": "Geöffnete Marmelade / Konfitüre"
                      },
                      {
                            "value": "rawEggs",
                            "label": "Frische rohe Eier (mit Schale)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const food = inputs.foodType;
      
      let maxDays = 3;
      let zone = 'Mittleres Fach (ca. 4-5 °C)';
      let freezeMonths = 3;
      let tip = 'In luftdichter Dose aufbewahren und vor dem Verzehr auf über 70 °C erhitzen.';
      
      if (food === 'mincedMeat') {
        maxDays = 1;
        zone = 'Kälteste Zone über dem Gemüsefach (unterste Glasplatte ca. 2 °C)';
        freezeMonths = 2;
        tip = 'Muss am Kauftag zubereitet werden! Durch die große Oberfläche vermehren sich Keime explosionsartig.';
      } else if (food === 'rawPoultry') {
        maxDays = 2;
        zone = 'Kälteste Zone über dem Gemüsefach (ca. 2 °C)';
        freezeMonths = 6;
        tip = 'Ausgetretenen Fleischsaft sofort entsorgen, Hände und Schneidebrett heiß mit Seife waschen.';
      } else if (food === 'rawBeef') {
        maxDays = 4;
        zone = 'Kälteste Zone (ca. 2 °C)';
        freezeMonths = 12;
        tip = 'Rindfleisch am Stück verdirbt deutlich langsamer als Geflügel oder Hackfleisch.';
      } else if (food === 'openedMilk') {
        maxDays = 5;
        zone = 'Mittleres Fach oder Türfach (ca. 4-7 °C)';
        freezeMonths = 0;
        tip = 'Geöffnete Milch nicht im warmen Zimmer stehen lassen; pasteurisierte Milch wird nach 4-5 Tagen sauer.';
      } else if (food === 'openedJam') {
        maxDays = 60;
        zone = 'Oberes Fach oder Kühlschranktür (ca. 6-8 °C)';
        freezeMonths = 0;
        tip = 'Immer mit sauberem Löffel entnehmen! Verhindert das Eintragen von Schimmelsporen.';
      } else if (food === 'rawEggs') {
        maxDays = 28;
        zone = 'Mittleres oder oberes Fach (das Türfach schwankt beim Öffnen zu stark)';
        freezeMonths = 0;
        tip = 'Die 28 Tage sind das gesetzliche Mindesthaltbarkeitsdatum ab Legedatum – rechnen Sie ab dem Datum auf der Packung, nicht ab dem Einkauf. Nach Ablauf Eier nur noch durcherhitzt essen.';
      }
      
      return {
        primary: { id: 'days', label: 'Empfohlene Lagerdauer im Kühlschrank', value: maxDays, formattedValue: maxDays === 1 ? 'Max. 1 Tag (am Kauftag verbrauchen)' : 'ca. ' + maxDays + ' Tage', highlight: true },
        secondary: [
          { id: 'zone', label: 'Optimaler Kühlschrank-Bereich', value: 0, formattedValue: zone },
          { id: 'freeze', label: 'Im Gefrierfach haltbar (-18 °C)', value: freezeMonths, formattedValue: freezeMonths > 0 ? 'ca. ' + freezeMonths + ' Monate' : 'Einfrieren nicht empfohlen' },
          { id: 'hygieneTip', label: 'Wichtiger Hygiene-Hinweis', value: 0, formattedValue: tip },
        ],
        summaryText: 'Dieses Lebensmittel ist im Kühlschrank ' + (maxDays === 1 ? 'maximal 1 Tag' : 'ca. ' + maxDays + ' Tage') + ' haltbar (' + zone + '). ' + tip,
      };
    },
    formula: "Lagerung bei 2 °C bis 7 °C; Kälteste Zone = Glasplatte direkt über dem Gemüsefach (ca. 2 °C)",
    formulaExplanation: "Warme Luft steigt im Kühlschrank nach oben: Das oberste Fach hat ca. 8 °C, die Glasplatte über dem Gemüsefach nur ca. 2 °C. Leicht verderbliche Fleisch- und Fischwaren gehören zwingend ganz nach unten.",
    workedExample: {
          "title": "Beispiel: Gekochte Nudeln oder Suppenreste aufbewahren",
          "inputValues": [
                {
                      "label": "Lebensmittel",
                      "value": "Gekochte Reste"
                }
          ],
          "steps": [
                "Reste innerhalb von 2 Stunden nach dem Kochen abkühlen lassen",
                "In einer verschlossenen Glas- oder Frischhaltedose im mittleren Fach lagern",
                "Binnen 2 bis maximal 3 Tagen aufbrauchen"
          ],
          "result": "ca. 3 Tage Haltbarkeit"
    },
    content: {
      intro: 'Dieser Frischeplaner bestimmt die sichere Haltbarkeit von geöffneten Lebensmitteln, Fleisch, Fisch und Speiseresten bei 4 °C bis 7 °C Kühlschranktemperatur.',
      details: 'Roher Fisch und Hackfleisch müssen am Tag des Einkaufs verzehrt werden. Gekochte Speisereste halten 2 bis 3 Tage in dichten Behältern; geöffnete H-Milch 4 bis 5 Tage; Hartkäse am Stück mehrere Wochen.',
    },
    faqs: [
      { question: 'Welche Zone im Kühlschrank ist die kälteste?', answer: 'Die Glasplatte direkt über dem Gemüsefach (ca. 2 bis 3 °C); hier gehören leicht verderblicher Fisch und Fleisch hin; ganz oben und in der Tür ist es mit 7 bis 9 °C am wärmsten.' },
      { question: 'Darf man heiße Speisen direkt in den Kühlschrank stellen?', answer: 'Nein, heiße Töpfe erwärmen den gesamten Kühlschrankinnenraum und gefährden andere Lebensmittel; Speisen zuerst im kalten Wasserbad auf Raumtemperatur abkühlen lassen.' },
    ],
    relatedSlugs: ['marmelade-geliermittel-rechner', 'fleisch-kerntemperatur-garzeit-rechner', 'salz-lake-poekel-rechner'],
  },
  {
    id: "tee-ziehzeit-temperatur-rechner",
    slug: "tee-ziehzeit-temperatur-rechner",
    name: "Tee-Ziehzeit- & Temperatur-Rechner (Grüner, Schwarzer & Kräutertee)",
    shortName: "Tee Ziehzeit-Rechner",
    category: "kochen-backen",
    subcategory: "Getränke",
    metaTitle: 'Tee Ziehzeit Rechner – Optimale Wassertemperatur & Ziehdauer',
    metaDescription: 'Finden Sie die passende Wassertemperatur und Ziehdauer für Grünen Tee (70–80 °C), Schwarzen Tee (90–95 °C) sowie Kräuter- und Früchtetee (sprudelnd kochend, wie vom BfR empfohlen).',
    h1: 'Tee Ziehzeit Rechner – Temperatur & Ziehdauer für besten Geschmack',
    shortDescription: 'Ermittelt die ideale Wassertemperatur, Ziehzeit und Teeblatt-Dosierung je Tasse für Grüntee, Schwarztee, Oolong und Kräuteraufgüsse.',
    searchKeywords: ["tee ziehzeit rechner wassertemperatur grad","gruener tee temperatur 70 grad nicht bitter","schwarzer tee ziehzeit 3 minuten anregend","kraeutertee sprudelnd kochend ziehen lassen"],
    inputs: [
          {
                "id": "teaType",
                "label": "Teesorte",
                "type": "select",
                "defaultValue": "green",
                "options": [
                      {
                            "value": "green",
                            "label": "Grüner Tee (Sencha, Bancha – 70 bis 80 °C, ca. 2 Min.)"
                      },
                      {
                            "value": "matcha",
                            "label": "Matcha (Besen-Zubereitung – 60 bis 65 °C, schaumig schlagen)"
                      },
                      {
                            "value": "white",
                            "label": "Weißer Tee (Pai Mu Tan – 75 bis 80 °C, ca. 3–4 Min.)"
                      },
                      {
                            "value": "black",
                            "label": "Schwarzer Tee (Darjeeling, Earl Grey, Assam – 90 bis 95 °C, ca. 3–4 Min.)"
                      },
                      {
                            "value": "oolong",
                            "label": "Oolong Tee (halbfermentiert – 80 bis 90 °C, ca. 3 Min.)"
                      },
                      {
                            "value": "herbal",
                            "label": "Kräutertee / Kamille / Pfefferminze (100 °C sprudelnd kochend, 6–8 Min.)"
                      },
                      {
                            "value": "fruit",
                            "label": "Früchtetee (100 °C sprudelnd kochend, 8–10 Min.)"
                      }
                ]
          },
          {
                "id": "waterAmountMl",
                "label": "Wassermenge",
                "type": "number",
                "defaultValue": 250,
                "min": 100,
                "max": 2000,
                "step": 50,
                "unit": "ml"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const tea = inputs.teaType || 'green';
      const waterMl = inputs.waterAmountMl !== undefined && inputs.waterAmountMl !== '' ? Math.max(0, Number(inputs.waterAmountMl)) : 250;
      
      let temp = 75;
      let brewMins = 2;
      let teaGramsPerLiter = 12; // ca. 2-3g je Tasse (250ml)
      let effect = 'Harmonisch, feinherb, reich an Catechinen und L-Theanin.';
      
      if (tea === 'matcha') {
        temp = 65;
        brewMins = 0; // Aufschlagen mit Bambusbesen
        effect = 'Wird traditionell mit dem Bambusbesen (Chasen) ca. 20–30 Sekunden schaumig geschlagen; reich an Koffein und L-Theanin.';
      } else if (tea === 'white') {
        temp = 75;
        brewMins = 3.5;
        effect = 'Sehr mild, blumig und samtig; verträgt schonende Mehrfachaufgüsse.';
      } else if (tea === 'black') {
        temp = 95;
        brewMins = 3;
        effect = 'Kräftig und anregend; nach ca. 3 Minuten ist das Koffein größtenteils gelöst, längere Ziehzeiten lösen mehr herbe Gerbstoffe.';
      } else if (tea === 'oolong') {
        temp = 85;
        brewMins = 3;
        effect = 'Komplexes Aroma; traditionell in mehreren kurzen Aufgüssen genossen.';
      } else if (tea === 'herbal') {
        temp = 100;
        brewMins = 7;
        effect = 'Laut BfR mit sprudelnd kochendem Wasser aufgießen und mindestens 5 Minuten ziehen lassen; abgedeckt bleibt der Aufguss heißer.';
      } else if (tea === 'fruit') {
        temp = 100;
        brewMins = 9;
        effect = 'Sprudelnd kochendes Wasser (100 °C) und 8 bis 10 Minuten Ziehdauer für volles Fruchtaroma und mikrobiologische Sicherheit.';
      }
      
      const teaLeavesGrams = Math.round((waterMl / 1000) * teaGramsPerLiter * 10) / 10;
      const teabagsEquiv = Math.ceil(teaLeavesGrams / 2.0); // ca. 2g je Beutel
      
      return {
        primary: { id: 'brewTime', label: 'Optimale Ziehzeit', value: brewMins, formattedValue: brewMins > 0 ? formatMeasure(brewMins, 1) + ' Minuten' : 'Sofort schaumig schlagen (Matcha)', highlight: true },
        secondary: [
          { id: 'temperature', label: 'Optimale Wassertemperatur', value: temp, formattedValue: temp + ' °C' },
          { id: 'teaLeaves', label: 'Teeblätter-Menge', value: teaLeavesGrams, formattedValue: formatMeasure(teaLeavesGrams, 1) + ' g (ca. ' + teabagsEquiv + ' Beutel bzw. TL)' },
          { id: 'effectInfo', label: 'Geschmack & Wirkung', value: 0, formattedValue: effect },
        ],
        summaryText: 'Für ' + waterMl + ' ml Wasser benötigen Sie ca. ' + formatMeasure(teaLeavesGrams, 1) + ' g Teeblätter. Wasser auf ' + temp + ' °C temperieren und ' + (brewMins > 0 ? formatMeasure(brewMins, 1) + ' Minuten ziehen lassen' : 'schaumig schlagen') + '. ' + effect,
      };
    },
    formula: "Teemenge (g) = (Wasservolumen / 1.000) × 12 g; Echte Tees (Camellia sinensis): 60 bis 95 °C; Kräuter- & Früchtetee: 100 °C",
    formulaExplanation: "Grüner und weißer Tee enthalten empfindliche Aminosäuren und Catechine, die bei über 80 °C übermäßig Bitterstoffe freisetzen. Kräuter- und Früchtetees verlangen mikrobiologisch 100 °C.",
    workedExample: {
          "title": "Beispiel: Eine Kanne Grüner Tee (750 ml)",
          "inputValues": [
                {
                      "label": "Wasser",
                      "value": "750 ml"
                },
                {
                      "label": "Tee",
                      "value": "Grüner Tee"
                }
          ],
          "steps": [
                "Wasser aufkochen und ca. 6 bis 8 Minuten auf 75 °C abkühlen lassen",
                "Teemenge berechnen: 0,75 l × 12 g/l = 9 g Teeblätter (ca. 3–4 gehäufte Teelöffel)",
                "Genau 2 Minuten abgedeckt ziehen lassen, danach Blätter abseihen"
          ],
          "result": "75 °C Wassertemperatur, 2 Minuten Ziehzeit"
    },
    content: {
      intro: 'Dieser Teerechner optimiert Wassertemperatur, Ziehdauer und Blattmenge für Grüntee, Schwarztee, Weißen Tee, Oolong sowie Kräuter- und Früchteaufgüsse.',
      details: 'Grüner Tee (z. B. Sencha oder Bancha) entfaltet seinen ausgewogenen Geschmack am besten bei 70 °C bis 80 °C und ca. 2 Minuten Ziehzeit; kochendes Wasser verbrennt zarte Blattstrukturen und macht den Tee adstringierend bitter. Schwarzer Tee (Darjeeling, Ceylon, Assam) verlangt 90 °C bis 95 °C heißes Wasser und 3 bis 4 Minuten Ziehzeit. Kräuter- und Früchtetees hingegen sind getrocknete Pflanzenteile, die nach Empfehlung des Bundesinstituts für Risikobewertung (BfR) mit sprudelnd kochendem Wasser aufgegossen werden und mindestens fünf Minuten ziehen sollten.',
    },
    faqs: [
      { question: 'Warum muss Kräuter- und Früchtetee zwingend mit 100 °C kochendem Wasser zubereitet werden?', answer: 'Kräuter-, Blüten- und Früchtetees sind getrocknete Pflanzenteile, auf denen Bakterien, Hefen oder Schimmelpilze sitzen können, gelegentlich auch Krankheitserreger wie Salmonellen. Das Bundesinstitut für Risikobewertung (BfR) empfiehlt deshalb, sie mit sprudelnd kochendem Wasser aufzugießen und mindestens fünf Minuten ziehen zu lassen. Heißwasserspender mit 80 bis 85 °C reichen dafür nach BfR nicht aus.' },
      { question: 'Wirkt schwarzer Tee nach längerer Ziehzeit beruhigend?', answer: 'Nein, Koffein wird nicht abgebaut. In den ersten 2 bis 3 Minuten löst sich der Großteil des leicht wasserlöslichen Koffeins rasch in den Aufguss. Lässt man den Tee länger ziehen (4 bis 5 Minuten), lösen sich vermehrt Gerbstoffe (Tannine), und der Tee schmeckt spürbar herber. Dass diese Gerbstoffe die Wirkung des Koffeins deutlich dämpfen, wird oft behauptet, ist aber nicht gut belegt.' },
      { question: 'Wie kühlt kochendes Wasser am schnellsten auf 70 bis 80 °C ab?', answer: 'Nach dem Aufkochen kühlt ein geschlossener Wasserkocher in etwa 6 bis 8 Minuten auf 75 °C ab. Schneller geht es durch das Umgießen in eine kalte Teekanne (Temperaturverlust ca. 10 °C) oder durch die Zugabe eines kleinen Schusses kaltem Leitungswasser.' },
    ],
    relatedSlugs: ['kaffee-wasser-verhaeltnis-rechner', 'temperatur-umrechner', 'zeit-umrechner'],
  },
  {
    id: "kalorien-rezept-rechner",
    slug: "kalorien-rezept-rechner",
    name: "Rezept-Kalorien-Rechner (Gesamtkalorien & Makros pro Portion)",
    shortName: "Rezept-Kalorien-Rechner",
    category: "kochen-backen",
    subcategory: "Ernährung & Diät",
    metaTitle: 'Rezept Kalorien Rechner – kcal & Makros pro Portion',
    metaDescription: 'Berechnen Sie die Gesamtkalorien (kcal) und Makronährstoffe (Kohlenhydrate, Eiweiß, Fett) eines Rezepts nach Hauptzutaten und Portionen.',
    h1: 'Rezept Kalorien Rechner – Nährwerte & Makros pro Portion ermitteln',
    shortDescription: 'Berechnet Kalorien und Makros pro Portion für eigene Rezepte.',
    searchKeywords: ["rezept kalorien rechner kcal pro portion berechnen","makros rezept kohlenhydrate eiweiss fett gramm","rezept naehrwerte selbst berechnen online","kalorien pro teller mahlzeit rechner"],
    inputs: [
          {
                "id": "carbsG",
                "label": "Kohlenhydrate gesamt im Rezept",
                "type": "number",
                "defaultValue": 120,
                "min": 0,
                "max": 2000,
                "step": 5,
                "unit": "g KH"
          },
          {
                "id": "proteinG",
                "label": "Eiweiß / Protein gesamt",
                "type": "number",
                "defaultValue": 60,
                "min": 0,
                "max": 1000,
                "step": 5,
                "unit": "g Eiweiß"
          },
          {
                "id": "fatG",
                "label": "Fett gesamt (Öl, Butter, Nüsse)",
                "type": "number",
                "defaultValue": 30,
                "min": 0,
                "max": 1000,
                "step": 5,
                "unit": "g Fett"
          },
          {
                "id": "portionsCount",
                "label": "Anzahl Portionen des Rezepts",
                "type": "number",
                "defaultValue": 3,
                "min": 1,
                "max": 20,
                "step": 1,
                "unit": "Portionen"
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const carbs = Number(inputs.carbsG) || 0;
      const protein = Number(inputs.proteinG) || 0;
      const fat = Number(inputs.fatG) || 0;
      const portions = Number(inputs.portionsCount) || 1;
      
      // Energie physiologischer Brennwert nach Atwater:
      // 1 g KH = 4.1 kcal (17 kJ)
      // 1 g Eiweiß = 4.1 kcal (17 kJ)
      // 1 g Fett = 9.3 kcal (37 kJ)
      const totalKcal = (carbs * 4.1) + (protein * 4.1) + (fat * 9.3);
      const totalKj = totalKcal * 4.184;
      
      const kcalPerPortion = totalKcal / portions;
      const carbsPerPortion = carbs / portions;
      const proteinPerPortion = protein / portions;
      const fatPerPortion = fat / portions;
      
      return {
        primary: { id: 'kcalPortion', label: 'Kalorien pro Portion', value: kcalPerPortion, formattedValue: formatMeasure(kcalPerPortion, 0) + ' kcal', highlight: true },
        secondary: [
          { id: 'totalKcal', label: 'Gesamtkalorien des Rezepts', value: totalKcal, formattedValue: formatMeasure(totalKcal, 0) + ' kcal (' + formatMeasure(totalKj, 0) + ' kJ)' },
          { id: 'carbsP', label: 'Kohlenhydrate p.P.', value: carbsPerPortion, formattedValue: formatMeasure(carbsPerPortion, 1) + ' g' },
          { id: 'proteinP', label: 'Eiweiß p.P.', value: proteinPerPortion, formattedValue: formatMeasure(proteinPerPortion, 1) + ' g' },
          { id: 'fatP', label: 'Fett p.P.', value: fatPerPortion, formattedValue: formatMeasure(fatPerPortion, 1) + ' g' },
        ],
        summaryText: 'Das gesamte Rezept liefert ' + formatMeasure(totalKcal, 0) + ' kcal. Aufgeteilt auf ' + portions + ' Portionen sind das genau ' + formatMeasure(kcalPerPortion, 0) + ' kcal pro Portion (KH: ' + formatMeasure(carbsPerPortion, 1) + ' g, EW: ' + formatMeasure(proteinPerPortion, 1) + ' g, Fett: ' + formatMeasure(fatPerPortion, 1) + ' g).',
      };
    },
    formula: "kcal = (Kohlenhydrate × 4,1) + (Eiweiß × 4,1) + (Fett × 9,3); kcal p.P. = Gesamtkalorien / Portionen",
    formulaExplanation: "Fett hat mit über 9 kcal pro Gramm mehr als doppelt so viel Energie wie Kohlenhydrate und Proteine (je ca. 4,1 kcal/g).",
    workedExample: {
          "title": "Beispiel: Pasta mit Lachs für 2 Personen (160 g KH, 50 g Eiweiß, 25 g Fett)",
          "inputValues": [
                {
                      "label": "KH",
                      "value": "160 g"
                },
                {
                      "label": "Eiweiß",
                      "value": "50 g"
                },
                {
                      "label": "Fett",
                      "value": "25 g"
                },
                {
                      "label": "Portionen",
                      "value": "2"
                }
          ],
          "steps": [
                "Gesamt = (160 × 4,1) + (50 × 4,1) + (25 × 9,3) = 656 + 205 + 232,5 = 1.093,5 kcal",
                "Pro Portion = 1.093,5 / 2 ≈ 547 kcal"
          ],
          "result": "547 kcal pro Portion"
    },
    content: {
      intro: 'Dieser Nährwertrechner rechnet aus den Gesamtmengen an Kohlenhydraten, Eiweiß und Fett eines Rezepts die Gesamtkalorien und teilt sie auf die Portionen auf. Die Makro-Summen tragen Sie selbst ein, etwa aus den Nährwertangaben der Zutaten.',
      details: 'Formel: kcal = Kohlenhydrate × 4,1 + Eiweiß × 4,1 + Fett × 9,3; pro Portion wird durch die Portionszahl geteilt. Werte pro 100 g des fertigen Gerichts rechnet der Rechner nicht aus; dafür teilen Sie die Gesamtkalorien durch das gewogene Endgewicht und multiplizieren mit 100.',
    },
    faqs: [
      { question: 'Warum wiegt das fertige Gericht weniger als die Summe der rohen Zutaten?', answer: 'Beim Braten und Backen verdampft Wasser; die Kalorienkonzentration pro 100 Gramm Fertiggericht steigt dadurch an, während die Gesamtkalorienzahl unverändert bleibt.' },
      { question: 'Müssen Gewürze bei der Kalorienberechnung mitgezählt werden?', answer: 'Salz, Pfeffer und getrocknete Kräuter in üblichen Haushaltsmengen haben vernachlässigbar geringe Kalorienwerte; Bratfette und Zucker müssen jedoch grammgenau erfasst werden.' },
    ],
    relatedSlugs: ['portionsrechner', 'nudeln-rohmaerk-gewicht-rechner', 'zucker-ersatz-rechner', 'eiweiss-eigelb-ersatz-rechner'],
  },
  {
    id: "schokolade-temperieren-rechner",
    slug: "schokolade-temperieren-rechner",
    name: "Schokolade-Temperieren-Rechner (Impfmethode & Kuvertüre-Temperaturen)",
    shortName: "Schokolade temperieren",
    category: "kochen-backen",
    subcategory: "Backzutaten",
    metaTitle: 'Schokolade temperieren Rechner – Impfmethode, Kuvertüre',
    metaDescription: 'Berechnen Sie die exakten Temperaturen und Impfmengen (2/3 schmelzen bei 45 °C, 1/3 Impfschokolade bei 27 °C zugeben) für Zartbitter-, Vollmilch- und weiße Kuvertüre.',
    h1: 'Schokolade temperieren Rechner – Perfekter Glanz & Knack nach Impfmethode',
    shortDescription: 'Ermittelt Impfmengen und Arbeitstemperaturen für Kuvertüre.',
    searchKeywords: ["schokolade temperieren rechner impfmethode","kuvertuere schmelzen temperatur zartbitter vollmilch weiss","schokolade impfen mengenverhaeltnis 2 drittel 1 drittel","pralinen schokolade glanz knack beta kristalle"],
    inputs: [
          {
                "id": "totalChocolateG",
                "label": "Gesamtmenge Schokolade / Kuvertüre",
                "type": "number",
                "defaultValue": 300,
                "min": 50,
                "max": 5000,
                "step": 25,
                "unit": "g"
          },
          {
                "id": "chocType",
                "label": "Schokoladensorte",
                "type": "select",
                "defaultValue": "dark",
                "options": [
                      {
                            "value": "dark",
                            "label": "Zartbitter-Kuvertüre (Schmelzen 45-50 °C, Kühlen 28 °C, Arbeiten 31-32 °C)"
                      },
                      {
                            "value": "milk",
                            "label": "Vollmilch-Kuvertüre (Schmelzen 45 °C, Kühlen 27 °C, Arbeiten 29-30 °C)"
                      },
                      {
                            "value": "white",
                            "label": "Weiße Kuvertüre (Schmelzen 40-45 °C, Kühlen 26 °C, Arbeiten 28-29 °C)"
                      }
                ]
          }
    ],
    calculate: (inputs: Record<string, any>) => {
      const totalG = inputs.totalChocolateG !== undefined && inputs.totalChocolateG !== '' ? Math.max(0, Number(inputs.totalChocolateG)) : 300;
      const type = inputs.chocType || 'dark';
      
      // Impfmethode: 2/3 der Schokolade schmelzen, 1/3 fein gehackt unterrühren
      const meltPortionG = Math.round((totalG * 2) / 3);
      const seedPortionG = totalG - meltPortionG;
      
      let meltTemp = '45 °C bis 50 °C';
      let coolTemp = 'ca. 28 °C';
      let workTemp = '31 °C bis 32 °C';
      
      if (type === 'milk') {
        meltTemp = 'ca. 45 °C';
        coolTemp = 'ca. 27 °C';
        workTemp = '29 °C bis 30 °C';
      } else if (type === 'white') {
        meltTemp = '40 °C bis 45 °C (sehr hitzeempfindlich!)';
        coolTemp = 'ca. 26 °C';
        workTemp = '28 °C bis 29 °C';
      }
      
      return {
        primary: { id: 'meltPortion', label: 'Im Wasserbad schmelzen (2/3)', value: meltPortionG, formattedValue: meltPortionG + ' g (bei ' + meltTemp + ')', highlight: true },
        secondary: [
          { id: 'seedPortion', label: 'Fein gehackt zum Impfen einrühren (1/3)', value: seedPortionG, formattedValue: seedPortionG + ' g (bis ' + coolTemp + ' erreicht ist)', highlight: true },
          { id: 'workTemperature', label: 'Optimale Verarbeitungstemperatur', value: 0, formattedValue: workTemp },
          { id: 'crystalType', label: 'Ziel-Kristallform', value: 0, formattedValue: 'Stabile Beta-V-Kristalle (für Glanz & Knack)' },
        ],
        summaryText: 'Schmelzen Sie ' + meltPortionG + ' g Schokolade schonend im Wasserbad auf ' + meltTemp + '. Nehmen Sie die Schüssel vom Wasserbad und rühren Sie die restlichen ' + seedPortionG + ' g gehackte Schokolade ein, bis die Masse auf ' + coolTemp + ' abgekühlt ist. Bei ' + workTemp + ' verarbeiten.',
      };
    },
    formula: "Schmelzanteil = 2/3 des Gesamtgewichts; Impfanteil = 1/3 des Gesamtgewichts",
    formulaExplanation: "Richtiges Vorkristallisieren bildet stabile Beta-V-Kakaobutterkristalle. Dadurch zieht sich die Schokolade beim Erkalten leicht zusammen, löst sich perfekt aus der Form und bekommt einen seidigen Glanz ohne grauen Fettreif.",
    workedExample: {
          "title": "Beispiel: 300 g Zartbitterkuvertüre für Pralinen temperieren",
          "inputValues": [
                {
                      "label": "Menge",
                      "value": "300 g"
                },
                {
                      "label": "Sorte",
                      "value": "Zartbitter"
                }
          ],
          "steps": [
                "200 g (2/3) im warmen Wasserbad auf 48 °C schmelzen",
                "100 g (1/3) feingehackt unterrühren, bis alles geschmolzen ist und 28 °C erreicht sind",
                "Ganz kurz erwärmen auf 31-32 °C Arbeitstemperatur"
          ],
          "result": "200 g schmelzen, 100 g impfen (31-32 °C)"
    },
    content: {
      intro: 'Das Temperieren von Kuvertüre schmilzt Schokolade kontrolliert, um stabile Kristallformen (Form-V-Kristalle) für knackigen Bruch und seidigen Glanz ohne grauen Fettreif zu erzeugen.',
      details: 'Drei-Stufen-Methode (Zartbitter): 1. Schmelzen auf 45–48 °C (alle alten Kristalle lösen); 2. Abkühlen unter Rühren (Impfen) auf 27–28 °C (Kristallkeime bilden); 3. Wiedererwärmen auf Arbeitstemperatur 31–32 °C (Vollmilch: 29–30 °C, Weiß: 28–29 °C).',
    },
    faqs: [
      { question: 'Was passiert, wenn nur ein einziger Wassertropfen in die geschmolzene Schokolade gelangt?', answer: 'Die Schokolade "stockt" augenblicklich zu einem zähen, klumpigen Teig: Der Zucker löst sich im Wasser und trennt sich vom Kakaofett.' },
      { question: 'Was ist die Impfmethode beim Temperieren?', answer: 'Zwei Drittel der Kuvertüre im Wasserbad schmelzen, von der Hitze nehmen und das restliche feingehackte Drittel kalte Kuvertüre unterrühren, bis die perfekte Arbeitstemperatur erreicht ist.' },
    ],
    relatedSlugs: ['backzeit-temperatur-umluft-oberhitze-rechner', 'temperatur-umrechner', 'cups-in-gramm-rechner'],
  },
];
