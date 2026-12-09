import { CalculationResult, ResultItem } from '@/types/calculator';
import { formatNumber, formatCurrency, formatPercent } from '@/lib/formatters';
import { getTaxConfig, currentTaxYear, TaxYearConfig } from '@/data/regulated/tax';

/**
 * Pure mathematische Formel für die tarifliche Einkommensteuer nach § 32a Abs. 1 EStG
 * @param zvE Zu versteuerndes Einkommen in Euro (auf vollen Euro abgerundet)
 * @param config Gesetzliche Steuerkonfiguration des Veranlagungszeitraums
 * @returns Tarifliche Einkommensteuer in Euro (abgerundet nach § 32a Abs. 1 Satz 6 EStG)
 */
export function computeEStSingle(zvE: number, config: TaxYearConfig): number {
  const x = Math.max(0, Math.floor(zvE));

  if (x <= config.grundfreibetrag) {
    // Zone 1: Nullzone (Grundfreibetrag)
    return 0;
  }

  if (x <= config.zone2Limit) {
    // Zone 2: Erste Progressionszone
    const y = (x - config.grundfreibetrag) / 10000;
    const est = (config.zone2Coeff * y + config.zone2Base) * y;
    return Math.floor(est);
  }

  if (x <= config.zone3Limit) {
    // Zone 3: Zweite Progressionszone
    const z = (x - config.zone2Limit) / 10000;
    const est = (config.zone3Coeff * z + config.zone3Base) * z + config.zone3Offset;
    return Math.floor(est);
  }

  if (x <= config.zone4Limit) {
    // Zone 4: Proportionalzone (Spitzensteuersatz 42 %)
    const est = config.zone4Rate * x - config.zone4Offset;
    return Math.floor(est);
  }

  // Zone 5: Reichensteuer (45 %)
  const est = config.zone5Rate * x - config.zone5Offset;
  return Math.floor(est);
}

/**
 * Lohnsteuer in den Steuerklassen V und VI (§ 39b Abs. 2 Satz 7 EStG, PAP-Unterprogramme MST5-6 und UP5-6).
 * Grenzwerte W1–W3 je Jahr laut PAP bzw. Gesetzestext.
 */
const STKL5_GRENZEN: Record<number, [number, number, number]> = {
  2025: [13785, 34240, 222260],
  2026: [14071, 34939, 222260],
  // 2027 nach geltendem Recht unverändert (Reformentwurf BT-Drs. 21/8235 noch nicht beschlossen, Stand 9.12.2026)
  2027: [14071, 34939, 222260],
};

function up5und6(zx: number, config: TaxYearConfig): number {
  const st1 = computeEStSingle(Math.floor(zx * 1.25), config);
  const st2 = computeEStSingle(Math.floor(zx * 0.75), config);
  const diff = (st1 - st2) * 2;
  const mist = Math.floor(zx * 0.14);
  return mist > diff ? mist : diff;
}

export function computeLohnsteuerStkl5und6(zvE: number, config: TaxYearConfig): number {
  const [w1, w2, w3] = STKL5_GRENZEN[config.year] ?? STKL5_GRENZEN[2026];
  const zzx = Math.max(0, Math.floor(zvE));
  if (zzx > w2) {
    let st = up5und6(w2, config);
    if (zzx > w3) {
      st = st + Math.floor((w3 - w2) * 0.42);
      st = st + Math.floor((zzx - w3) * 0.45);
    } else {
      st = st + Math.floor((zzx - w2) * 0.42);
    }
    return st;
  }
  let st = up5und6(zzx, config);
  if (zzx > w1) {
    const vergl = st;
    const hoch = up5und6(w1, config) + Math.floor((zzx - w1) * 0.42);
    st = hoch < vergl ? hoch : vergl;
  }
  return st;
}

/**
 * Berechnet den Grenzsteuersatz bei einem gegebenen zvE
 */
export function computeMarginalTaxRate(zvE: number, config: TaxYearConfig): number {
  const x = Math.max(0, Math.floor(zvE));
  if (x <= config.grundfreibetrag) return 0;
  if (x <= config.zone2Limit) {
    const y = (x - config.grundfreibetrag) / 10000;
    return (2 * config.zone2Coeff * y + config.zone2Base) / 100;
  }
  if (x <= config.zone3Limit) {
    const z = (x - config.zone2Limit) / 10000;
    return (2 * config.zone3Coeff * z + config.zone3Base) / 100;
  }
  if (x <= config.zone4Limit) {
    return config.zone4Rate * 100;
  }
  return config.zone5Rate * 100;
}

/**
 * Berechnet den Solidaritätszuschlag nach § 3 und § 4 SolzG
 */
export function computeSolZ(est: number, isMarried: boolean, config: TaxYearConfig): number {
  if (est <= 0) return 0;
  const freigrenze = isMarried ? config.solzFreigrenzeMarried : config.solzFreigrenzeSingle;

  if (est <= freigrenze) {
    return 0;
  }

  // Milderungszone (§ 4 SolzG): SolZ darf 11,9 % des Überhangs nicht übersteigen
  const maxSolzMilderung = (est - freigrenze) * config.solzMilderungRate;
  const standardSolz = est * config.solzRate;

  const solz = Math.min(standardSolz, maxSolzMilderung);
  return Math.max(0, Math.round(solz * 100) / 100);
}

/**
 * Berechnet die Kirchensteuer (8 % in BY/BW, sonst 9 %)
 */
export function computeChurchTax(est: number, stateRate: number): number {
  if (est <= 0 || stateRate <= 0) return 0;
  return Math.round(est * (stateRate / 100) * 100) / 100;
}

/** Liest eine Zahl aus einer Eingabe (deutsches Komma erlaubt). Leere Eingabe → null, ungültig → NaN. */
function readNumberInput(raw: unknown): number | null {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  if (typeof raw === 'number') return raw;
  return parseFloat(String(raw).trim().replace(',', '.'));
}

/**
 * Obergrenze der SolZ-Milderungszone (§ 4 Satz 2 SolzG): Ab dieser Einkommensteuer ist der
 * Milderungsbetrag (11,9 % des Überhangs über die Freigrenze) größer als 5,5 % der Steuer,
 * es gilt also der volle Zuschlag. Wird aus den Config-Werten abgeleitet, nicht hart codiert.
 */
export function computeSolZMilderungEnd(isMarried: boolean, config: TaxYearConfig): number {
  const freigrenze = isMarried ? config.solzFreigrenzeMarried : config.solzFreigrenzeSingle;
  return (freigrenze * config.solzMilderungRate) / (config.solzMilderungRate - config.solzRate);
}

function describeSolZ(est: number, solz: number, isMarried: boolean, config: TaxYearConfig) {
  const freigrenze = isMarried ? config.solzFreigrenzeMarried : config.solzFreigrenzeSingle;
  const milderungEnd = computeSolZMilderungEnd(isMarried, config);
  const fullSolz = Math.round(est * config.solzRate * 100) / 100;
  let status: 'frei' | 'milderung' | 'voll' = 'voll';
  if (est <= freigrenze) status = 'frei';
  else if (solz < fullSolz) status = 'milderung';
  const statusText =
    status === 'frei'
      ? 'Kein Soli: Steuer liegt unter der Freigrenze'
      : status === 'milderung'
        ? 'Milderungszone: reduzierter Soli'
        : 'Voller Soli (5,5 % der Einkommensteuer)';
  return { freigrenze, milderungEnd, fullSolz, status, statusText };
}

// ==========================================
// 1. EINKOMMENSTEUERRECHNER (inkl. Soli-Modus)
// ==========================================
export function calculateEinkommensteuer(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);
  const isSplitting = inputs.tariffType === 'splitting';
  const stateRate = inputs.churchTaxRate === '8' ? 8 : inputs.churchTaxRate === '9' ? 9 : 0;
  const isSoliMode = inputs.mode === 'soli';

  // --- Modus: Soli aus bekannter Einkommensteuer (z. B. laut Steuerbescheid) ---
  if (isSoliMode) {
    const rawTax = readNumberInput(inputs.incomeTax);
    if (rawTax === null) {
      return {
        primary: { id: 'solz', label: 'Solidaritätszuschlag', value: 0, formattedValue: '-' },
        error: 'Bitte geben Sie die festgesetzte Einkommensteuer ein.',
      };
    }
    if (!Number.isFinite(rawTax) || rawTax < 0) {
      return {
        primary: { id: 'solz', label: 'Solidaritätszuschlag', value: 0, formattedValue: '-' },
        error: 'Die Einkommensteuer muss eine Zahl ab 0 € sein.',
      };
    }
    const est = rawTax;
    const solz = computeSolZ(est, isSplitting, config);
    const info = describeSolZ(est, solz, isSplitting, config);
    const kirchensteuer = computeChurchTax(est, stateRate);
    const effectiveRate = est > 0 ? (solz / est) * 100 : 0;
    const totalTax = est + solz + kirchensteuer;

    const secondary: ResultItem[] = [
      { id: 'solzStatus', label: 'Soli-Status', value: info.statusText, formattedValue: info.statusText },
      {
        id: 'solzFreigrenze',
        label: `Soli-Freigrenze ${config.year} (${isSplitting ? 'Zusammenveranlagung' : 'Einzelveranlagung'})`,
        value: info.freigrenze,
        formattedValue: formatCurrency(info.freigrenze),
        helpText: 'Bis zu dieser Einkommensteuer fällt kein Solidaritätszuschlag an (§ 3 Abs. 3 SolzG).',
      },
      {
        id: 'solzMilderungEnde',
        label: 'Ende der Milderungszone (ab hier voller Soli)',
        value: info.milderungEnd,
        formattedValue: `${formatNumber(info.milderungEnd, 0)} €`,
        helpText: 'Zwischen Freigrenze und diesem Wert beträgt der Soli höchstens 11,9 % des Betrags über der Freigrenze (§ 4 SolzG).',
      },
      { id: 'solzEffectiveRate', label: 'Soli in % der Einkommensteuer', value: effectiveRate, formattedValue: formatPercent(effectiveRate) },
    ];
    if (info.status === 'milderung') {
      secondary.push({
        id: 'solzMilderungVorteil',
        label: 'Ersparnis durch die Milderungszone',
        value: info.fullSolz - solz,
        formattedValue: formatCurrency(info.fullSolz - solz),
        helpText: `Ohne Milderungszone wären 5,5 % = ${formatCurrency(info.fullSolz)} fällig.`,
      });
    }
    secondary.push(
      { id: 'kirchensteuer', label: stateRate > 0 ? `Kirchensteuer (${stateRate} %)` : 'Kirchensteuer', value: kirchensteuer, formattedValue: formatCurrency(kirchensteuer) },
      { id: 'totalTax', label: 'Einkommensteuer + Soli + Kirchensteuer', value: totalTax, formattedValue: formatCurrency(totalTax) },
    );

    const summary =
      info.status === 'frei'
        ? `Bei ${formatCurrency(est)} Einkommensteuer zahlen Sie keinen Solidaritätszuschlag. Die Freigrenze ${config.year} liegt bei ${formatCurrency(info.freigrenze)}.`
        : info.status === 'milderung'
          ? `Bei ${formatCurrency(est)} Einkommensteuer liegen Sie in der Milderungszone. Der Soli beträgt ${formatCurrency(solz)} statt ${formatCurrency(info.fullSolz)} (5,5 %).`
          : `Bei ${formatCurrency(est)} Einkommensteuer zahlen Sie den vollen Soli von 5,5 % = ${formatCurrency(solz)}.`;

    return {
      primary: { id: 'solz', label: 'Solidaritätszuschlag', value: solz, formattedValue: formatCurrency(solz), highlight: true },
      secondary,
      summaryText: summary,
    };
  }

  // --- Modus: Einkommensteuer aus dem zu versteuernden Einkommen ---
  const rawZvE = readNumberInput(inputs.taxableIncome);
  if (rawZvE === null) {
    return {
      primary: { id: 'einkommensteuer', label: 'Einkommensteuer', value: 0, formattedValue: '-' },
      error: 'Bitte geben Sie Ihr zu versteuerndes Einkommen ein.',
    };
  }
  if (!Number.isFinite(rawZvE) || rawZvE < 0) {
    return {
      primary: { id: 'einkommensteuer', label: 'Einkommensteuer', value: 0, formattedValue: '-' },
      error: 'Das zu versteuernde Einkommen muss eine Zahl ab 0 € sein.',
    };
  }
  const zvE = rawZvE;

  let est = 0;
  if (isSplitting) {
    est = computeEStSingle(Math.floor(zvE / 2), config) * 2;
  } else {
    est = computeEStSingle(zvE, config);
  }

  const solz = computeSolZ(est, isSplitting, config);
  const kirchensteuer = computeChurchTax(est, stateRate);
  const totalTax = est + solz + kirchensteuer;
  const netIncome = Math.max(0, zvE - totalTax);

  const avgTaxRate = zvE > 0 ? (est / zvE) * 100 : 0;
  const totalAvgRate = zvE > 0 ? (totalTax / zvE) * 100 : 0;
  const marginalRate = isSplitting
    ? computeMarginalTaxRate(Math.floor(zvE / 2), config)
    : computeMarginalTaxRate(zvE, config);
  const solzInfo = describeSolZ(est, solz, isSplitting, config);

  const solzSummary =
    solzInfo.status === 'frei'
      ? `Ihre Einkommensteuer liegt unter der Soli-Freigrenze von ${formatCurrency(solzInfo.freigrenze)}, es fällt kein Solidaritätszuschlag an.`
      : solzInfo.status === 'milderung'
        ? `Sie liegen in der Soli-Milderungszone: ${formatCurrency(solz)} statt ${formatCurrency(solzInfo.fullSolz)}.`
        : `Es fällt der volle Soli von 5,5 % an (${formatCurrency(solz)}).`;

  return {
    primary: {
      id: 'einkommensteuer',
      label: 'Einkommensteuer',
      value: est,
      formattedValue: formatCurrency(est),
    },
    secondary: [
      { id: 'totalTax', label: 'Gesamtsteuer (inkl. SolZ/KiSt)', value: totalTax, formattedValue: formatCurrency(totalTax) },
      { id: 'netIncome', label: 'Verbleibendes Netto-Einkommen', value: netIncome, formattedValue: formatCurrency(netIncome) },
      { id: 'avgTaxRate', label: 'Durchschnittssteuersatz', value: avgTaxRate, formattedValue: formatPercent(avgTaxRate) },
      { id: 'totalAvgRate', label: 'Effektive Gesamtsteuerquote', value: totalAvgRate, formattedValue: formatPercent(totalAvgRate) },
      { id: 'marginalRate', label: 'Grenzsteuersatz', value: marginalRate, formattedValue: formatPercent(marginalRate) },
      { id: 'solz', label: 'Solidaritätszuschlag', value: solz, formattedValue: formatCurrency(solz), helpText: solzInfo.statusText },
      {
        id: 'solzFreigrenze',
        label: `Soli-Freigrenze ${config.year}`,
        value: solzInfo.freigrenze,
        formattedValue: formatCurrency(solzInfo.freigrenze),
        helpText: `Voller Soli (5,5 %) erst ab ${formatNumber(solzInfo.milderungEnd, 0)} € Einkommensteuer; dazwischen gilt die Milderungszone.`,
      },
      { id: 'kirchensteuer', label: stateRate > 0 ? `Kirchensteuer (${stateRate} %)` : 'Kirchensteuer', value: kirchensteuer, formattedValue: formatCurrency(kirchensteuer) },
    ],
    summaryText: `Bei ${formatCurrency(zvE)} zu versteuerndem Einkommen (${isSplitting ? 'Splittingtarif' : 'Grundtarif'} ${config.year}) beträgt die Einkommensteuer ${formatCurrency(est)}, das sind ${formatPercent(avgTaxRate)} im Durchschnitt. ${solzSummary}`,
  };
}

// ==========================================
// 2. GRENZSTEUERSATZ-RECHNER
// ==========================================
export function calculateGrenzsteuersatz(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);
  const zvE = Math.max(0, Number(inputs.taxableIncome) || 0);
  const isSplitting = inputs.tariffType === 'splitting';
  const effectiveZvE = isSplitting ? Math.floor(zvE / 2) : zvE;

  const marginalRate = computeMarginalTaxRate(effectiveZvE, config);
  const est = isSplitting ? computeEStSingle(effectiveZvE, config) * 2 : computeEStSingle(effectiveZvE, config);
  const avgRate = zvE > 0 ? (est / zvE) * 100 : 0;

  // Bestimme Tarifzone
  let zoneName = 'Zone 1: Steuerfreies Existenzminimum (Grundfreibetrag)';
  let nextThreshold = config.grundfreibetrag;
  let distToNext = Math.max(0, config.grundfreibetrag - effectiveZvE);

  if (effectiveZvE > config.grundfreibetrag && effectiveZvE <= config.zone2Limit) {
    zoneName = 'Zone 2: Erste Progressionszone (14 % bis ~24 %)';
    nextThreshold = config.zone2Limit;
    distToNext = config.zone2Limit - effectiveZvE;
  } else if (effectiveZvE > config.zone2Limit && effectiveZvE <= config.zone3Limit) {
    zoneName = 'Zone 3: Zweite Progressionszone (~24 % bis 42 %)';
    nextThreshold = config.zone3Limit;
    distToNext = config.zone3Limit - effectiveZvE;
  } else if (effectiveZvE > config.zone3Limit && effectiveZvE <= config.zone4Limit) {
    zoneName = 'Zone 4: Proportionalzone (Spitzensteuersatz 42 %)';
    nextThreshold = config.zone5Limit;
    distToNext = config.zone5Limit - effectiveZvE;
  } else if (effectiveZvE > config.zone4Limit) {
    zoneName = 'Zone 5: Reichensteuer (Höchstsatz 45 %)';
    nextThreshold = 0;
    distToNext = 0;
  }

  // Steuer auf die nächsten 1.000 € Gehaltserhöhung
  const estPlus1000 = isSplitting
    ? computeEStSingle(Math.floor((zvE + 1000) / 2), config) * 2
    : computeEStSingle(zvE + 1000, config);
  const taxOn1000 = estPlus1000 - est;

  return {
    primary: {
      id: 'marginalRate',
      label: 'Grenzsteuersatz',
      value: marginalRate,
      formattedValue: formatPercent(marginalRate),
    },
    secondary: [
      { id: 'avgRate', label: 'Durchschnittssteuersatz', value: avgRate, formattedValue: formatPercent(avgRate) },
      { id: 'zoneName', label: 'Aktuelle Tarifzone', value: 0, formattedValue: zoneName },
      { id: 'taxOn1000', label: 'Steuer auf die nächsten 1.000 €', value: taxOn1000, formattedValue: formatCurrency(taxOn1000) },
      { id: 'distToNext', label: 'Abstand zur nächsten Tarifstufe', value: distToNext, formattedValue: distToNext > 0 ? formatCurrency(distToNext) : 'Bereits in Höchstzone' },
    ],
  };
}

// ==========================================
// 3. BRUTTO-NETTO-RECHNER (FLAGSHIP PAYROLL)
// ==========================================
export function calculateBruttoNetto(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);

  const parsedGross = readNumberInput(inputs.grossSalary);
  if (parsedGross === null) {
    return {
      primary: { id: 'monthlyNet', label: 'Netto pro Monat', value: 0, formattedValue: '-' },
      error: 'Bitte geben Sie Ihr Bruttogehalt ein.',
    };
  }
  if (!Number.isFinite(parsedGross) || parsedGross < 0) {
    return {
      primary: { id: 'monthlyNet', label: 'Netto pro Monat', value: 0, formattedValue: '-' },
      error: 'Das Bruttogehalt muss eine Zahl ab 0 € sein.',
    };
  }
  const rawGross = parsedGross;
  const isAnnual = inputs.period === 'year';
  const isHourly = inputs.period === 'hour';
  const weeklyHours = readNumberInput(inputs.weeklyHours);
  if (isHourly && (weeklyHours === null || !Number.isFinite(weeklyHours) || weeklyHours <= 0 || weeklyHours > 80)) {
    return {
      primary: { id: 'monthlyNet', label: 'Netto pro Monat', value: 0, formattedValue: '-' },
      error: 'Bitte geben Sie Ihre Wochenstunden ein (mehr als 0 und höchstens 80).',
    };
  }
  // Stundenlohn: Monat = Stundenlohn × Wochenstunden × 13/3 (13 Wochen je Quartal, wie in der Lohnabrechnung üblich)
  const monthlyGross = isHourly ? rawGross * (weeklyHours as number) * (13 / 3) : isAnnual ? rawGross / 12 : rawGross;
  const annualGross = monthlyGross * 12;
  const isWerkstudent = inputs.employmentType === 'werkstudent';

  const taxClass = String(inputs.taxClass || '1');
  const hasChurchTax = inputs.churchTax === 'yes' || inputs.churchTax === true;
  const state = String(inputs.federalState || 'other');
  const churchTaxRate = hasChurchTax ? (state === 'bayern' || state === 'baden_wuerttemberg' ? 8 : 9) : 0;
  const numChildren = Math.max(0, parseInt(inputs.children || '0', 10) || 0);
  const age = Math.max(0, parseInt(inputs.age || '30', 10) || 0);
  const isPrivateKv = inputs.healthInsuranceType === 'private';
  const pkvMonthlyRaw = readNumberInput(inputs.pkvMonthly);
  const pkvMonthly = isPrivateKv && pkvMonthlyRaw !== null && Number.isFinite(pkvMonthlyRaw) ? Math.max(0, pkvMonthlyRaw) : 0;
  const parsedZusatz = readNumberInput(inputs.kvZusatzbeitrag);
  const kvZusatz = parsedZusatz !== null && Number.isFinite(parsedZusatz)
    ? Math.max(0, parsedZusatz)
    : config.zusatzbeitragKrankenversicherungDurchschnitt * 100;
  const showEmployerShare = inputs.showEmployerShare === true || inputs.showEmployerShare === 'true' || inputs.showEmployerShare === 'yes';

  // --- SOZIALVERSICHERUNG (MONATLICH) ---
  let anRv = 0;
  let anAv = 0;
  let anKv = 0;
  let anPv = 0;
  let agRv = 0;
  let agAv = 0;
  let agKv = 0;
  let agPv = 0;

  // Rentenversicherung
  const rvGross = Math.min(monthlyGross, config.bbgRentenversicherungMonat);
  anRv = rvGross * (config.beitragssatzRentenversicherung / 2);
  agRv = anRv;

  // Arbeitslosenversicherung
  const avGross = Math.min(monthlyGross, config.bbgRentenversicherungMonat);
  anAv = avGross * (config.beitragssatzArbeitslosenversicherung / 2);
  agAv = anAv;

  // Krankenversicherung (Pflegeversicherung mit eigener Grenze: 2027 nach geltendem Recht niedriger als die KV-Grenze)
  const kvGross = Math.min(monthlyGross, config.bbgKrankenversicherungMonat);
  const pvGross = Math.min(monthlyGross, config.bbgPflegeversicherungMonat);
  if (!isPrivateKv) {
    const totalKvRate = config.beitragssatzKrankenversicherungAllgemein + kvZusatz / 100;
    anKv = kvGross * (totalKvRate / 2);
    agKv = anKv;
  }

  // Aufteilung KV: allgemeiner Beitrag und Zusatzbeitrag (je zur Hälfte AN/AG)
  let anKvAllgemein = isPrivateKv ? 0 : kvGross * (config.beitragssatzKrankenversicherungAllgemein / 2);
  let anKvZusatz = isPrivateKv ? 0 : anKv - anKvAllgemein;

  // Pflegeversicherung
  let anPvBaseRate = 0;
  let pvAdjustmentRate = 0; // + Kinderlosenzuschlag bzw. − Abschlag ab dem 2. Kind (trägt allein der AN)
  if (!isPrivateKv) {
    const isSachsen = state === 'sachsen';
    anPvBaseRate = isSachsen ? config.pflegeSachsenAnteilAN : config.beitragssatzPflegeversicherung / 2;
    agPv = pvGross * (isSachsen ? config.pflegeSachsenAnteilAG : config.beitragssatzPflegeversicherung / 2);

    // Kinderlosenzuschlag: 0,6 % allein von AN ab 23 Jahren (§ 55 Abs. 3 SGB XI)
    if (age >= 23 && numChildren === 0) {
      pvAdjustmentRate = config.pflegeZuschlagKinderlos;
    } else if (numChildren > 1) {
      // Abschlag vom 2. bis 5. Kind je 0,25 Beitragssatzpunkte (Kinder unter 25 Jahren)
      const eligibleKids = Math.min(4, numChildren - 1);
      pvAdjustmentRate = -eligibleKids * config.pflegeAbschlagKind;
    }
    anPv = pvGross * Math.max(0, anPvBaseRate + pvAdjustmentRate);
  }
  let anPvBase = pvGross * anPvBaseRate;

  // --- BESCHÄFTIGUNGSART: Minijob, Übergangsbereich (Midijob), Werkstudent ---
  const isMinijob = monthlyGross > 0 && monthlyGross <= config.minijobGrenze;
  const isUebergang = monthlyGross > config.minijobGrenze && monthlyGross <= config.midijobObergrenze;
  const ub = isUebergang ? computeUebergangsbereich(monthlyGross, config) : null;
  const rvRate = config.beitragssatzRentenversicherung;
  const avRate = config.beitragssatzArbeitslosenversicherung;

  if (isMinijob) {
    // Minijob (§ 8 SGB IV): AN zahlt nur den RV-Eigenanteil, AG Pauschalbeiträge; Lohnsteuer pauschal durch den AG.
    // Unter 175 € gilt die Mindestbeitragsbemessungsgrundlage (§ 163 Abs. 8 SGB VI): voller Beitrag aus 175 €,
    // der Arbeitgeber trägt weiter nur seine 15 % des echten Verdienstes, den Rest der Minijobber.
    anRv = monthlyGross < 175
      ? 175 * rvRate - monthlyGross * config.minijobPauschaleRv
      : monthlyGross * config.minijobRvEigenanteil;
    agRv = monthlyGross * config.minijobPauschaleRv;
    anAv = 0; agAv = 0; anPv = 0; agPv = 0; anPvBase = 0;
    anKv = 0; anKvAllgemein = 0; anKvZusatz = 0;
    agKv = isPrivateKv ? 0 : monthlyGross * config.minijobPauschaleKv;
  } else if (isWerkstudent) {
    // Werkstudentenprivileg (§ 6 Abs. 1 Nr. 3 SGB V, § 20 Abs. 1 SGB XI, § 27 Abs. 4 SGB III): nur Rentenversicherung.
    anKv = 0; agKv = 0; anKvAllgemein = 0; anKvZusatz = 0;
    anPv = 0; agPv = 0; anPvBase = 0;
    anAv = 0; agAv = 0;
    if (ub) {
      anRv = ub.beArbeitnehmer * (rvRate / 2);
      agRv = ub.beGesamt * rvRate - anRv;
    }
  } else if (ub) {
    // Übergangsbereich (§ 20 Abs. 2a SGB IV): reduzierte AN-Beiträge, AG-Anteil = Gesamtbeitrag − AN-Anteil.
    anRv = ub.beArbeitnehmer * (rvRate / 2);
    agRv = ub.beGesamt * rvRate - anRv;
    anAv = ub.beArbeitnehmer * (avRate / 2);
    agAv = ub.beGesamt * avRate - anAv;
    if (!isPrivateKv) {
      const kvRate = config.beitragssatzKrankenversicherungAllgemein + kvZusatz / 100;
      anKv = ub.beArbeitnehmer * (kvRate / 2);
      agKv = ub.beGesamt * kvRate - anKv;
      anKvAllgemein = ub.beArbeitnehmer * (config.beitragssatzKrankenversicherungAllgemein / 2);
      anKvZusatz = anKv - anKvAllgemein;
      anPvBase = ub.beArbeitnehmer * anPvBaseRate;
      // Kinderlosenzuschlag bzw. Kinderabschlag auf die beitragspflichtige Einnahme insgesamt
      anPv = Math.max(0, anPvBase + ub.beGesamt * pvAdjustmentRate);
      agPv = ub.beGesamt * config.beitragssatzPflegeversicherung - anPvBase;
    }
  }
  // Private Krankenversicherung: AN zahlt den Beitrag selbst, der AG zahlt einen steuerfreien Zuschuss von der Hälfte,
  // höchstens die Hälfte des GKV-Höchstbeitrags (§ 257 SGB V) bzw. des PV-Höchstbeitrags (§ 61 SGB XI).
  let pkvZuschuss = 0;
  if (isPrivateKv && !isMinijob && !isWerkstudent && pkvMonthly > 0) {
    const maxKv = config.bbgKrankenversicherungMonat * (config.beitragssatzKrankenversicherungAllgemein + config.zusatzbeitragKrankenversicherungDurchschnitt) / 2;
    const maxPv = config.bbgPflegeversicherungMonat * (state === 'sachsen' ? config.pflegeSachsenAnteilAG : config.beitragssatzPflegeversicherung / 2);
    pkvZuschuss = Math.min(pkvMonthly / 2, maxKv + maxPv);
    anKv = pkvMonthly - pkvZuschuss;
    agKv = pkvZuschuss;
  }
  const anPvAdjustment = anPv - anPvBase;

  const monthlySocialAN = anRv + anAv + anKv + anPv;
  const annualSocialAN = monthlySocialAN * 12;

  // --- LOHNSTEUER (JÄHRLICH) NACH § 39b Abs. 2 Satz 5 Nr. 3 EStG ---
  // Vorsorgepauschale wie im Programmablaufplan (PAP) des BMF. Bemessungsgrundlage ist immer der volle
  // Arbeitslohn: Der Übergangsbereich ist steuerlich unbeachtlich (BMF-Schreiben vom 14.08.2025, Rn. 7).
  const isSachsen = state === 'sachsen';
  // Teilbeträge in Euro und Cent (PAP: 2 Dezimalstellen, abgerundet); kleine Toleranz gegen Gleitkommafehler
  const toCent = (x: number) => Math.floor(x * 100 + 1e-6) / 100;

  // 1. Teilbetrag Rentenversicherung (Buchst. a) – nur wenn ein AN-Beitrag zur RV gezahlt wird
  const vspR = isMinijob ? 0 : toCent(Math.min(annualGross, config.bbgRentenversicherungJahr) * (config.beitragssatzRentenversicherung / 2));

  // 2. Teilbetrag Kranken- und Pflegeversicherung (Buchst. b, c): KVSATZAN = KVZ/2 + 7 % (ermäßigter Satz 14,0 %, § 243 SGB V),
  //    PVSATZAN = 1,8 % (Sachsen 2,3 %) + 0,6 % kinderlos bzw. − 0,25 % je Kind ab dem 2. Kind.
  //    Werkstudenten/Studenten zahlen keinen AN-Anteil zur KV/PV → kein Teilbetrag (BMF a. a. O., Rn. 16).
  let vspKvPv = 0;
  if (!isPrivateKv && !isWerkstudent && !isMinijob) {
    const kvSatzAn = kvZusatz / 100 / 2 + 0.07;
    const pvSatzAn = (isSachsen ? config.pflegeSachsenAnteilAN : config.beitragssatzPflegeversicherung / 2) + pvAdjustmentRate;
    vspKvPv = toCent(
      Math.min(annualGross, config.bbgKrankenversicherungJahr) * kvSatzAn +
        Math.min(annualGross, config.bbgPflegeversicherungJahr) * Math.max(0, pvSatzAn),
    );
  } else if (isPrivateKv && !isWerkstudent && !isMinijob) {
    // PKV: tatsächlicher Basisbeitrag abzüglich steuerfreiem AG-Zuschuss (PAP: PKPV − PKPVAGZ)
    vspKvPv = toCent(Math.max(0, (pkvMonthly - pkvZuschuss) * 12));
  }

  let vorsorgepauschale: number;
  if (config.year >= 2026) {
    // Ab 2026: keine Mindestvorsorgepauschale mehr (BMF a. a. O., Rn. 25). Neuer Teilbetrag Arbeitslosenversicherung
    // (Buchst. e, 1,3 %) in den Steuerklassen I–V, soweit er mit KV/PV zusammen 1.900 € nicht übersteigt.
    let vsp = vspR + vspKvPv;
    const isAvPflichtig = !isWerkstudent && !isMinijob;
    if (isAvPflichtig && taxClass !== '6') {
      const vspAlv = toCent(Math.min(annualGross, config.bbgRentenversicherungJahr) * (config.beitragssatzArbeitslosenversicherung / 2));
      const vspN = vspR + Math.min(1900, vspAlv + vspKvPv);
      if (vspN > vsp) vsp = vspN;
    }
    vorsorgepauschale = Math.ceil(vsp - 1e-9);
  } else {
    // Bis 2025: Mindestvorsorgepauschale 12 % des Arbeitslohns, höchstens 1.900 € (Steuerklasse III: 3.000 €)
    const minVsp = Math.min(taxClass === '3' ? 3000 : 1900, annualGross * 0.12);
    vorsorgepauschale = Math.ceil(vspR + Math.max(vspKvPv, toCent(minVsp)) - 1e-9);
  }
  const werbungskostenpauschale = 1230; // § 9a Satz 1 Nr. 1a EStG
  const sonderausgabenpauschbetrag = 36; // § 10c EStG

  // Ermittlung des fiktiven zu versteuernden Einkommens (zvE) je nach Steuerklasse (PAP: MZTABFB).
  // Steuerklasse VI: kein Arbeitnehmer-Pauschbetrag und kein Sonderausgaben-Pauschbetrag.
  const tabFreibetraege = taxClass === '6' ? 0 : werbungskostenpauschale + sonderausgabenpauschbetrag;
  const taxableBase = Math.max(0, Math.floor(annualGross - tabFreibetraege - vorsorgepauschale));

  let annualLohnsteuer = 0;
  if (taxClass === '1' || taxClass === '4') {
    annualLohnsteuer = computeEStSingle(taxableBase, config);
  } else if (taxClass === '2') {
    // Entlastungsbetrag für Alleinerziehende (§ 24b EStG): 4.260 €
    const baseWithAlleinerziehend = Math.max(0, taxableBase - 4260);
    annualLohnsteuer = computeEStSingle(baseWithAlleinerziehend, config);
  } else if (taxClass === '3') {
    // Splittingverfahren
    annualLohnsteuer = computeEStSingle(Math.floor(taxableBase / 2), config) * 2;
  } else if (taxClass === '5' || taxClass === '6') {
    // Steuerklassen V und VI nach § 39b Abs. 2 Satz 7 EStG (PAP: MST5-6)
    annualLohnsteuer = computeLohnsteuerStkl5und6(taxableBase, config);
  }
  // Minijob: Regelfall Pauschalsteuer von 2 %, die der Arbeitgeber trägt (§ 40a Abs. 2 EStG)
  if (isMinijob) annualLohnsteuer = 0;

  const monthlyLohnsteuer = Math.round((annualLohnsteuer / 12) * 100) / 100;

  // SolZ und Kirchensteuer
  const isMarried = taxClass === '3';
  const annualSolz = computeSolZ(annualLohnsteuer, isMarried, config);
  const monthlySolz = Math.round((annualSolz / 12) * 100) / 100;

  const annualChurchTax = computeChurchTax(annualLohnsteuer, churchTaxRate);
  const monthlyChurchTax = Math.round((annualChurchTax / 12) * 100) / 100;

  const monthlyTaxTotal = monthlyLohnsteuer + monthlySolz + monthlyChurchTax;
  const annualTaxTotal = annualLohnsteuer + annualSolz + annualChurchTax;

  const monthlyDeductions = monthlySocialAN + monthlyTaxTotal;
  const annualDeductions = annualSocialAN + annualTaxTotal;

  const monthlyNet = Math.max(0, monthlyGross - monthlyDeductions);
  const annualNet = Math.max(0, annualGross - annualDeductions);

  const netQuota = monthlyGross > 0 ? (monthlyNet / monthlyGross) * 100 : 0;
  const taxQuota = monthlyGross > 0 ? (monthlyTaxTotal / monthlyGross) * 100 : 0;
  const socialQuota = monthlyGross > 0 ? (monthlySocialAN / monthlyGross) * 100 : 0;

  // Arbeitgeberkosten
  const agSvTotal = agRv + agAv + agKv + agPv;
  // Umlagen U1/U2 (§ 7 Abs. 2 AAG) und Insolvenzgeldumlage (§ 358 Abs. 2 SGB III) bemessen sich nach dem Entgelt, nach dem
  // die Rentenversicherungsbeiträge bemessen werden: höchstens bis zur BBG der RV, im Übergangsbereich die reduzierte
  // beitragspflichtige Einnahme (BE gesamt), im Minijob der tatsächliche Verdienst (ohne die 175-€-Mindestbemessung)
  // mit den Umlagesätzen der Minijob-Zentrale. Die Unfallversicherung (BG) bleibt als Durchschnittssatz auf dem Brutto.
  const umlageBase = isMinijob ? monthlyGross : ub ? ub.beGesamt : rvGross;
  const u1Rate = isMinijob ? config.minijobUmlageU1 : config.umlageU1;
  const u2Rate = isMinijob ? config.minijobUmlageU2 : config.umlageU2;
  const u3Rate = isMinijob ? config.minijobInsolvenzgeldumlage : config.umlageU3Insolvenzgeld;
  const agUmlagen = umlageBase * (u1Rate + u2Rate + u3Rate) + monthlyGross * config.berufsgenossenschaftDurchschnitt;
  const agPauschsteuer = isMinijob ? monthlyGross * config.minijobPauschsteuer : 0;
  const monthlyEmployerTotal = monthlyGross + agSvTotal + agUmlagen + agPauschsteuer;

  // Kirchensteuer als Sonderausgabe (§ 10 Abs. 1 Nr. 4 EStG): grobe Erstattung über die Steuererklärung
  let churchRefundMarginal = 0;
  if (taxClass === '1' || taxClass === '4') churchRefundMarginal = computeMarginalTaxRate(taxableBase, config);
  else if (taxClass === '2') churchRefundMarginal = computeMarginalTaxRate(Math.max(0, taxableBase - 4260), config);
  else if (taxClass === '3') churchRefundMarginal = computeMarginalTaxRate(Math.floor(taxableBase / 2), config);
  const churchRefundYear = annualChurchTax * (churchRefundMarginal / 100);

  const pct = (rate: number) => formatPercent(rate * 100, 3);
  const noKvPv = isMinijob || isWerkstudent;
  const kvHelp = isMinijob
    ? 'Minijob: Sie zahlen keinen eigenen KV-Beitrag. Der Arbeitgeber zahlt eine Pauschale von 13 %, wenn Sie gesetzlich versichert sind.'
    : isWerkstudent
      ? 'Werkstudent: in der Kranken- und Pflegeversicherung versicherungsfrei (§ 6 Abs. 1 Nr. 3 SGB V). Ihre studentische Krankenversicherung zahlen Sie separat.'
      : isPrivateKv
        ? (pkvMonthly > 0
          ? `Privat versichert: ${formatCurrency(pkvMonthly)} PKV-Beitrag abzüglich ${formatCurrency(pkvZuschuss)} Arbeitgeberzuschuss. Der Eigenanteil mindert auch die Lohnsteuer (Vorsorgepauschale).`
          : 'Privat versichert: Tragen Sie Ihren monatlichen PKV-Beitrag ein. Ohne Beitrag rechnet der Rechner ab 2026 mit zu hoher Lohnsteuer, weil die Mindestvorsorgepauschale entfallen ist.')
        : `${pct(config.beitragssatzKrankenversicherungAllgemein / 2)} allgemeiner Beitrag (${formatCurrency(anKvAllgemein)}) + ${pct(kvZusatz / 200)} Zusatzbeitrag (${formatCurrency(anKvZusatz)})${ub ? `, berechnet auf die reduzierte Bemessungsgrundlage im Übergangsbereich (${formatCurrency(ub.beArbeitnehmer)})` : `, höchstens bis ${formatCurrency(config.bbgKrankenversicherungMonat)} Brutto (BBG)`}.`;
  let pvHelp = noKvPv
    ? 'Keine Beiträge zur Pflegeversicherung.'
    : isPrivateKv
      ? 'Privat versichert: private Pflegepflichtversicherung wird nicht berechnet.'
      : `Grundbeitrag ${pct(anPvBaseRate)} (${formatCurrency(anPvBase)})`;
  if (!noKvPv && !isPrivateKv && pvAdjustmentRate > 0) pvHelp += ` + Kinderlosenzuschlag ${pct(pvAdjustmentRate)} (${formatCurrency(anPvAdjustment)}).`;
  else if (!noKvPv && !isPrivateKv && pvAdjustmentRate < 0) pvHelp += ` − Abschlag für ${numChildren} Kinder (${formatCurrency(Math.abs(anPvAdjustment))}).`;
  else if (!noKvPv && !isPrivateKv) pvHelp += numChildren === 1 ? ', kein Kinderlosenzuschlag mit 1 Kind.' : ', kein Kinderlosenzuschlag unter 23 Jahren.';
  const rvHelp = isMinijob
    ? monthlyGross < 175
      ? `Minijob unter 175 €: voller Beitrag aus der Mindestbemessung von 175 € abzüglich 15 % Arbeitgeberanteil (Befreiung auf Antrag möglich).`
      : `Minijob: Eigenanteil ${pct(config.minijobRvEigenanteil)} (Befreiung auf Antrag möglich).`
    : ub
      ? `${pct(rvRate / 2)} auf die reduzierte Bemessungsgrundlage im Übergangsbereich (${formatCurrency(ub.beArbeitnehmer)} statt ${formatCurrency(monthlyGross)}).`
      : `${pct(rvRate / 2)} bis ${formatCurrency(config.bbgRentenversicherungMonat)} Brutto (BBG).`;
  const employmentLabel = isMinijob
    ? `Minijob (bis ${formatCurrency(config.minijobGrenze)}): keine Lohnsteuer für Sie, ${monthlyGross < 175 ? 'Rentenbeitrag aus der Mindestbemessung von 175 €' : `nur ${pct(config.minijobRvEigenanteil)} Rentenversicherung`}`
    : isWerkstudent
      ? `Werkstudent: nur Rentenversicherung${ub ? ', im Übergangsbereich reduziert' : ''}`
      : ub
        ? `Übergangsbereich (Midijob, ${formatCurrency(config.minijobGrenze + 0.01)} bis ${formatCurrency(config.midijobObergrenze)}): reduzierte Sozialabgaben`
        : 'Sozialversicherungspflichtige Beschäftigung';
  const hoursPerMonth = isHourly ? (weeklyHours as number) * (13 / 3) : 0;

  const secondary: ResultItem[] = [];
  if (isHourly) {
    const netPerHour = hoursPerMonth > 0 ? monthlyNet / hoursPerMonth : 0;
    secondary.push(
      { id: 'hourlyNet', label: 'Netto pro Stunde', value: netPerHour, formattedValue: formatCurrency(netPerHour), helpText: `Bei ${formatNumber(weeklyHours as number, 2)} Wochenstunden sind das rund ${formatNumber(hoursPerMonth, 2)} Stunden im Monat (× 13/3 Wochen).` },
      { id: 'hoursPerMonth', label: 'Arbeitsstunden pro Monat', value: hoursPerMonth, formattedValue: formatNumber(hoursPerMonth, 2) },
    );
  }
  secondary.push(
    { id: 'employment', label: 'Beschäftigungsart', value: employmentLabel, formattedValue: employmentLabel },
    { id: 'annualNet', label: 'Netto pro Jahr', value: annualNet, formattedValue: formatCurrency(annualNet) },
    { id: 'monthlyGross', label: 'Brutto pro Monat', value: monthlyGross, formattedValue: formatCurrency(monthlyGross) },
    { id: 'totalDeductions', label: 'Gesamtabzüge monatlich', value: monthlyDeductions, formattedValue: formatCurrency(monthlyDeductions) },
    { id: 'lohnsteuer', label: 'Lohnsteuer', value: monthlyLohnsteuer, formattedValue: formatCurrency(monthlyLohnsteuer) },
    { id: 'solz', label: 'Solidaritätszuschlag', value: monthlySolz, formattedValue: formatCurrency(monthlySolz) },
    { id: 'kirchensteuer', label: churchTaxRate > 0 ? `Kirchensteuer (${churchTaxRate} %)` : 'Kirchensteuer', value: monthlyChurchTax, formattedValue: formatCurrency(monthlyChurchTax) },
  );
  if (churchRefundYear > 0) {
    secondary.push({
      id: 'kirchensteuerErstattung',
      label: 'Kirchensteuer: Steuerersparnis als Sonderausgabe (ca. pro Jahr)',
      value: churchRefundYear,
      formattedValue: formatCurrency(churchRefundYear),
      helpText: `Gezahlte Kirchensteuer (${formatCurrency(annualChurchTax)} im Jahr) mindert in der Steuererklärung Ihr Einkommen. Bei Ihrem Grenzsteuersatz von ${formatPercent(churchRefundMarginal)} sinkt die Einkommensteuer um etwa diesen Betrag.`,
    });
  }
  secondary.push(
    {
      id: 'socialTotal',
      label: 'Sozialabgaben gesamt (AN)',
      value: monthlySocialAN,
      formattedValue: formatCurrency(monthlySocialAN),
      helpText: `${formatPercent(socialQuota)} Ihres Bruttos gehen an ${noKvPv ? 'die Rentenversicherung' : 'KV, PV, RV und AV'}.`,
    },
    { id: 'krankenversicherung', label: 'Krankenversicherung (AN)', value: anKv, formattedValue: formatCurrency(anKv), helpText: kvHelp },
    { id: 'kvZusatzbeitrag', label: `davon Zusatzbeitrag (AN, ${pct(kvZusatz / 200)})`, value: anKvZusatz, formattedValue: formatCurrency(anKvZusatz) },
    { id: 'pflegeversicherung', label: 'Pflegeversicherung (AN)', value: anPv, formattedValue: formatCurrency(anPv), helpText: pvHelp },
  );
  if (anPvAdjustment !== 0) {
    secondary.push({
      id: 'pvKinderAnpassung',
      label: anPvAdjustment > 0 ? 'davon Kinderlosenzuschlag PV' : 'davon Kinderabschlag PV',
      value: anPvAdjustment,
      formattedValue: formatCurrency(anPvAdjustment),
    });
  }
  secondary.push(
    { id: 'rentenversicherung', label: 'Rentenversicherung (AN)', value: anRv, formattedValue: formatCurrency(anRv), helpText: rvHelp },
    { id: 'arbeitslosenversicherung', label: 'Arbeitslosenversicherung (AN)', value: anAv, formattedValue: formatCurrency(anAv), helpText: noKvPv ? 'Keine Beiträge zur Arbeitslosenversicherung.' : ub ? `${pct(avRate / 2)} auf die reduzierte Bemessungsgrundlage im Übergangsbereich.` : `${pct(avRate / 2)} bis ${formatCurrency(config.bbgRentenversicherungMonat)} Brutto (BBG).` },
    { id: 'netQuota', label: 'Nettoquote vom Brutto', value: netQuota, formattedValue: formatPercent(netQuota) },
    { id: 'taxQuota', label: 'Steuerabzugsquote', value: taxQuota, formattedValue: formatPercent(taxQuota) },
    { id: 'socialQuota', label: 'Sozialabgabenquote', value: socialQuota, formattedValue: formatPercent(socialQuota) },
  );

  if (showEmployerShare) {
    secondary.push(
      { id: 'agKrankenversicherung', label: 'Krankenversicherung (AG)', value: agKv, formattedValue: formatCurrency(agKv), helpText: isPrivateKv ? (pkvZuschuss > 0 ? 'Steuerfreier Arbeitgeberzuschuss zur privaten Kranken- und Pflegeversicherung.' : 'Ohne PKV-Beitrag kein Arbeitgeberzuschuss berechnet.') : isMinijob ? 'Pauschalbeitrag von 13 % des Minijob-Verdienstes (§ 249b SGB V).' : isWerkstudent ? 'Werkstudent: kein Arbeitgeberbeitrag zur Krankenversicherung.' : ub ? 'Im Übergangsbereich zahlt der Arbeitgeber mehr als die Hälfte: Gesamtbeitrag auf die reduzierte Bemessungsgrundlage abzüglich Ihres Anteils.' : 'Gleicher Anteil wie beim Arbeitnehmer, inkl. halbem Zusatzbeitrag.' },
      { id: 'agPflegeversicherung', label: 'Pflegeversicherung (AG)', value: agPv, formattedValue: formatCurrency(agPv), helpText: 'Ohne Kinderlosenzuschlag – den zahlt allein der Arbeitnehmer.' },
      { id: 'agRentenversicherung', label: 'Rentenversicherung (AG)', value: agRv, formattedValue: formatCurrency(agRv) },
      { id: 'agArbeitslosenversicherung', label: 'Arbeitslosenversicherung (AG)', value: agAv, formattedValue: formatCurrency(agAv) },
      { id: 'agSocialTotal', label: 'Sozialabgaben gesamt (AG)', value: agSvTotal, formattedValue: formatCurrency(agSvTotal) },
      {
        id: 'agUmlagen',
        label: 'Umlagen U1, U2, Insolvenzgeld & Unfallversicherung (AG)',
        value: agUmlagen,
        formattedValue: formatCurrency(agUmlagen),
        helpText: `${isMinijob ? 'Sätze der Minijob-Zentrale' : 'Richtwerte'}: U1 ${pct(u1Rate)}, U2 ${pct(u2Rate)}, Insolvenzgeldumlage ${pct(u3Rate)}, berechnet auf ${formatCurrency(umlageBase)}${!isMinijob && !ub && monthlyGross > config.bbgRentenversicherungMonat ? ' (Beitragsbemessungsgrenze der Rentenversicherung)' : ub ? ' (reduzierte Bemessungsgrundlage im Übergangsbereich)' : ''}; Berufsgenossenschaft Ø ${pct(config.berufsgenossenschaftDurchschnitt)} auf das volle Brutto. ${isMinijob ? 'Der BG-Beitrag kann' : 'Ihre Kasse und BG können'} abweichen.`,
      },
      { id: 'svGesamt', label: 'Sozialversicherung gesamt (AN + AG)', value: monthlySocialAN + agSvTotal, formattedValue: formatCurrency(monthlySocialAN + agSvTotal) },
    );
  }
  secondary.push({ id: 'employerTotal', label: 'Arbeitgeber-Gesamtkosten (monatlich)', value: monthlyEmployerTotal, formattedValue: formatCurrency(monthlyEmployerTotal) });
  if (showEmployerShare) {
    secondary.push({ id: 'employerTotalYear', label: 'Arbeitgeber-Gesamtkosten (jährlich)', value: monthlyEmployerTotal * 12, formattedValue: formatCurrency(monthlyEmployerTotal * 12) });
  }

  return {
    primary: {
      id: 'monthlyNet',
      label: 'Netto pro Monat',
      value: monthlyNet,
      formattedValue: formatCurrency(monthlyNet),
    },
    secondary,
    summaryText:
      (isHourly ? `Bei ${formatCurrency(rawGross)} Stundenlohn und ${formatNumber(weeklyHours as number, 2)} Wochenstunden sind das ${formatCurrency(monthlyGross)} brutto im Monat. ` : '') +
      `Von ${formatCurrency(monthlyGross)} brutto bleiben ${formatCurrency(monthlyNet)} netto im Monat${isHourly && hoursPerMonth > 0 ? ` (${formatCurrency(monthlyNet / hoursPerMonth)} netto pro Stunde)` : ''}. ` +
      (isMinijob
        ? `Als Minijob zahlen Sie keine Lohnsteuer und nur ${formatCurrency(anRv)} Rentenversicherung. `
        : isWerkstudent
          ? `Als Werkstudent zahlen Sie nur Rentenversicherung (${formatCurrency(anRv)}) und ${formatCurrency(monthlyTaxTotal)} Steuern. `
          : `Abgezogen werden ${formatCurrency(monthlyTaxTotal)} Steuern und ${formatCurrency(monthlySocialAN)} Sozialabgaben (KV ${formatCurrency(anKv)}, PV ${formatCurrency(anPv)}, RV ${formatCurrency(anRv)}, AV ${formatCurrency(anAv)})${ub ? ', reduziert im Übergangsbereich' : ''}. `) +
      `Ihr Arbeitgeber zahlt insgesamt rund ${formatCurrency(monthlyEmployerTotal)}.`,
    taxDetails: { vorsorgepauschale, taxableBase, annualLohnsteuer, tabFreibetraege },
    warning: isMinijob
      ? `Bis ${formatCurrency(config.minijobGrenze)} im Monat ist das ein Minijob. Die genauen Abgaben zeigt der Minijob-Rechner.`
      : undefined,
  };
}

// ==========================================
// 4. NETTO-BRUTTO-RECHNER (INVERSION)
// ==========================================
export function calculateNettoBrutto(inputs: Record<string, any>): CalculationResult {
  const desiredNet = Math.max(0, Number(inputs.desiredNet) || 0);
  const isAnnual = inputs.period === 'year';
  const targetMonthlyNet = isAnnual ? desiredNet / 12 : desiredNet;

  // Numerische Bisektionsmethode zur exakten Ermittlung des erforderlichen Bruttogehalts
  let low = targetMonthlyNet;
  let high = targetMonthlyNet * 3.5 + 5000;
  let requiredMonthlyGross = targetMonthlyNet;

  for (let iter = 0; iter < 45; iter++) {
    const mid = (low + high) / 2;
    const simInputs = {
      ...inputs,
      grossSalary: mid,
      period: 'month',
    };
    const res = calculateBruttoNetto(simInputs);
    const simNet = typeof res.primary.value === 'number' ? res.primary.value : Number(res.primary.value) || 0;

    if (Math.abs(simNet - targetMonthlyNet) < 0.02) {
      requiredMonthlyGross = mid;
      break;
    }
    if (simNet < targetMonthlyNet) {
      low = mid;
    } else {
      high = mid;
    }
    requiredMonthlyGross = mid;
  }

  const requiredAnnualGross = requiredMonthlyGross * 12;
  const verifiedRes = calculateBruttoNetto({ ...inputs, grossSalary: requiredMonthlyGross, period: 'month' });
  const verifiedNet = typeof verifiedRes.primary.value === 'number' ? verifiedRes.primary.value : Number(verifiedRes.primary.value) || 0;

  return {
    primary: {
      id: 'requiredGross',
      label: isAnnual ? 'Erforderliches Jahresbrutto' : 'Erforderliches Monatsbrutto',
      value: isAnnual ? requiredAnnualGross : requiredMonthlyGross,
      formattedValue: formatCurrency(isAnnual ? requiredAnnualGross : requiredMonthlyGross),
    },
    secondary: [
      { id: 'monthlyGross', label: 'Monatliches Brutto', value: requiredMonthlyGross, formattedValue: formatCurrency(requiredMonthlyGross) },
      { id: 'annualGross', label: 'Jährliches Brutto', value: requiredAnnualGross, formattedValue: formatCurrency(requiredAnnualGross) },
      { id: 'desiredNet', label: 'Ziel-Netto', value: desiredNet, formattedValue: formatCurrency(desiredNet) },
      { id: 'totalDeductions', label: 'Darin enthaltene Gesamtabzüge', value: requiredMonthlyGross - targetMonthlyNet, formattedValue: formatCurrency(requiredMonthlyGross - targetMonthlyNet) },
      { id: 'verifiedNet', label: 'Tatsächlich erzieltes Netto', value: verifiedNet, formattedValue: formatCurrency(verifiedNet) },
    ],
  };
}

// ==========================================
// 5. SOLIDARITÄTSZUSCHLAG-RECHNER
// ==========================================
export function calculateSolidaritaetszuschlag(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);
  const incomeTax = Math.max(0, Number(inputs.incomeTax) || 0);
  const isMarried = inputs.maritalStatus === 'married';
  const freigrenze = isMarried ? config.solzFreigrenzeMarried : config.solzFreigrenzeSingle;

  const solz = computeSolZ(incomeTax, isMarried, config);
  const isExempt = incomeTax <= freigrenze;
  const isMilderung = !isExempt && solz < incomeTax * config.solzRate;

  let statusText = 'Vollständig befreit (unter Freigrenze)';
  if (!isExempt && isMilderung) statusText = 'In Milderungszone (reduzierter SolZ-Satz)';
  if (!isExempt && !isMilderung) statusText = 'Voller Solidaritätszuschlag (5,5 %)';

  const effectiveRate = incomeTax > 0 ? (solz / incomeTax) * 100 : 0;

  return {
    primary: {
      id: 'solz',
      label: 'Solidaritätszuschlag',
      value: solz,
      formattedValue: formatCurrency(solz),
    },
    secondary: [
      { id: 'statusText', label: 'Status', value: 0, formattedValue: statusText },
      { id: 'freigrenze', label: 'Geltende SolZ-Freigrenze', value: freigrenze, formattedValue: formatCurrency(freigrenze) },
      { id: 'effectiveRate', label: 'Effektiver SolZ-Satz auf Steuer', value: effectiveRate, formattedValue: formatPercent(effectiveRate) },
      { id: 'totalWithSolz', label: 'Steuer inkl. SolZ', value: incomeTax + solz, formattedValue: formatCurrency(incomeTax + solz) },
    ],
  };
}

// ==========================================
// 6. KIRCHENSTEUER-RECHNER
// ==========================================
export function calculateKirchensteuer(inputs: Record<string, any>): CalculationResult {
  const est = Math.max(0, Number(inputs.incomeTax) || 0);
  const stateRate = inputs.churchTaxRate === '8' ? 8 : 9;
  const kirchensteuer = computeChurchTax(est, stateRate);

  // Kirchensteuer ist als Sonderausgabe steuerlich abzugsfähig (§ 10 Abs. 1 Nr. 4 EStG)
  const estimatedMarginalRate = Math.min(42, Math.max(14, Number(inputs.marginalRate || 30)));
  const taxSavingsFromDeduction = kirchensteuer * (estimatedMarginalRate / 100);
  const netKirchensteuer = Math.max(0, kirchensteuer - taxSavingsFromDeduction);

  return {
    primary: {
      id: 'kirchensteuer',
      label: 'Kirchensteuer (Brutto)',
      value: kirchensteuer,
      formattedValue: formatCurrency(kirchensteuer),
    },
    secondary: [
      { id: 'netKirchensteuer', label: 'Tatsächliche Nettobelastung (nach Steuerabzug)', value: netKirchensteuer, formattedValue: formatCurrency(netKirchensteuer) },
      { id: 'taxSavings', label: 'Steuerersparnis durch Sonderausgabenabzug', value: taxSavingsFromDeduction, formattedValue: formatCurrency(taxSavingsFromDeduction) },
      { id: 'rate', label: 'Kirchensteuersatz', value: stateRate, formattedValue: `${stateRate} %` },
    ],
  };
}

// ==========================================
// 7. SOZIALABGABEN-RECHNER
// ==========================================
export function calculateSozialabgaben(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);
  const monthlyGross = Math.max(0, Number(inputs.monthlyGross) || 0);
  const state = String(inputs.federalState || 'other');
  const numChildren = Math.max(0, parseInt(inputs.children || '0', 10));
  const age = Math.max(0, parseInt(inputs.age || '30', 10));
  const kvZusatz = Math.max(0, Number(inputs.kvZusatzbeitrag ?? config.zusatzbeitragKrankenversicherungDurchschnitt * 100));

  // Rentenversicherung
  const rvGross = Math.min(monthlyGross, config.bbgRentenversicherungMonat);
  const anRv = rvGross * (config.beitragssatzRentenversicherung / 2);
  const agRv = anRv;

  // Arbeitslosenversicherung
  const anAv = rvGross * (config.beitragssatzArbeitslosenversicherung / 2);
  const agAv = anAv;

  // Krankenversicherung
  const kvGross = Math.min(monthlyGross, config.bbgKrankenversicherungMonat);
  const totalKvRate = config.beitragssatzKrankenversicherungAllgemein + kvZusatz / 100;
  const anKv = kvGross * (totalKvRate / 2);
  const agKv = anKv;

  // Pflegeversicherung
  const isSachsen = state === 'sachsen';
  let anPvRate = isSachsen ? config.pflegeSachsenAnteilAN : config.beitragssatzPflegeversicherung / 2;
  const pvGross = Math.min(monthlyGross, config.bbgPflegeversicherungMonat);
  const agPv = pvGross * (isSachsen ? config.pflegeSachsenAnteilAG : config.beitragssatzPflegeversicherung / 2);

  if (age >= 23 && numChildren === 0) {
    anPvRate += config.pflegeZuschlagKinderlos;
  } else if (numChildren > 1) {
    const eligibleKids = Math.min(4, numChildren - 1);
    anPvRate = Math.max(0.01, anPvRate - eligibleKids * config.pflegeAbschlagKind);
  }
  const anPv = pvGross * anPvRate;

  const totalAn = anRv + anAv + anKv + anPv;
  const totalAg = agRv + agAv + agKv + agPv;
  const grandTotal = totalAn + totalAg;

  return {
    primary: {
      id: 'totalAn',
      label: 'Arbeitnehmer-Sozialabgaben',
      value: totalAn,
      formattedValue: formatCurrency(totalAn),
    },
    secondary: [
      { id: 'totalAg', label: 'Arbeitgeber-Sozialabgaben', value: totalAg, formattedValue: formatCurrency(totalAg) },
      { id: 'grandTotal', label: 'Gesamte Sozialversicherungsbeiträge', value: grandTotal, formattedValue: formatCurrency(grandTotal) },
      { id: 'anRv', label: 'Rentenversicherung (AN)', value: anRv, formattedValue: formatCurrency(anRv) },
      { id: 'anKv', label: 'Krankenversicherung (AN)', value: anKv, formattedValue: formatCurrency(anKv) },
      { id: 'anPv', label: 'Pflegeversicherung (AN)', value: anPv, formattedValue: formatCurrency(anPv) },
      { id: 'anAv', label: 'Arbeitslosenversicherung (AN)', value: anAv, formattedValue: formatCurrency(anAv) },
      { id: 'anPercentage', label: 'SV-Belastung Arbeitnehmer', value: monthlyGross > 0 ? (totalAn / monthlyGross) * 100 : 0, formattedValue: formatPercent(monthlyGross > 0 ? (totalAn / monthlyGross) * 100 : 0) },
    ],
  };
}

// ==========================================
// 8. ARBEITGEBERKOSTEN-RECHNER
// ==========================================
export function calculateArbeitgeberkosten(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);
  const monthlyGross = Math.max(0, Number(inputs.monthlyGross) || 0);

  // SV-Arbeitgeberanteile
  const rvGross = Math.min(monthlyGross, config.bbgRentenversicherungMonat);
  const kvGross = Math.min(monthlyGross, config.bbgKrankenversicherungMonat);

  const agRv = rvGross * (config.beitragssatzRentenversicherung / 2);
  const agAv = rvGross * (config.beitragssatzArbeitslosenversicherung / 2);
  const agKv = kvGross * ((config.beitragssatzKrankenversicherungAllgemein + config.zusatzbeitragKrankenversicherungDurchschnitt) / 2);
  const agPv = Math.min(monthlyGross, config.bbgPflegeversicherungMonat) * (config.beitragssatzPflegeversicherung / 2);

  const agSvTotal = agRv + agAv + agKv + agPv;

  // Umlagen: U1, U2 und Insolvenzgeldumlage bemessen sich nach dem rentenversicherungspflichtigen Entgelt
  // (höchstens bis zur BBG der Rentenversicherung). Die Unfallversicherung (BG) bleibt als Durchschnittssatz auf dem Brutto.
  const u1 = rvGross * config.umlageU1;
  const u2 = rvGross * config.umlageU2;
  const u3 = rvGross * config.umlageU3Insolvenzgeld;
  const bg = monthlyGross * config.berufsgenossenschaftDurchschnitt;

  const totalUmlagen = u1 + u2 + u3 + bg;
  const totalEmployerCosts = monthlyGross + agSvTotal + totalUmlagen;
  const additionalCostPercentage = monthlyGross > 0 ? ((totalEmployerCosts - monthlyGross) / monthlyGross) * 100 : 0;

  return {
    primary: {
      id: 'totalCosts',
      label: 'Arbeitgeber-Gesamtkosten (monatlich)',
      value: totalEmployerCosts,
      formattedValue: formatCurrency(totalEmployerCosts),
    },
    secondary: [
      { id: 'annualCosts', label: 'Gesamtkosten pro Jahr', value: totalEmployerCosts * 12, formattedValue: formatCurrency(totalEmployerCosts * 12) },
      { id: 'brutto', label: 'Bruttogehalt (Mitarbeiter)', value: monthlyGross, formattedValue: formatCurrency(monthlyGross) },
      { id: 'svTotal', label: 'Gesetzliche SV-Beiträge (AG-Anteil)', value: agSvTotal, formattedValue: formatCurrency(agSvTotal) },
      { id: 'umlagen', label: 'Umlagen U1, U2, U3 & Berufsgenossenschaft', value: totalUmlagen, formattedValue: formatCurrency(totalUmlagen) },
      { id: 'costFactor', label: 'Lohnnebenkosten-Aufschlag', value: additionalCostPercentage, formattedValue: formatPercent(additionalCostPercentage) },
    ],
    warning: monthlyGross > 0 && monthlyGross <= config.midijobObergrenze
      ? `Bis ${formatCurrency(config.midijobObergrenze)} Brutto gelten Sonderregeln: Minijobs bis ${formatCurrency(config.minijobGrenze)} mit Pauschalabgaben, darüber der Übergangsbereich (Midijob), in dem der Arbeitgeber mehr als die Hälfte der Beiträge trägt. Diese Werte berechnet der Rechner nicht; nutzen Sie dafür den Minijob-Rechner oder den Brutto-Netto-Rechner mit Arbeitgeberanteil.`
      : undefined,
  };
}

// ==========================================
// 9. MINIJOB-RECHNER
// ==========================================
export function calculateMinijob(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);
  const earnings = Math.min(config.minijobGrenze, Math.max(0, Number(inputs.earnings) || config.minijobGrenze));
  const hasRvOptOut = inputs.rvOptOut === 'yes' || inputs.rvOptOut === true;

  // Rentenversicherung Eigenanteil (3,6 %): 18,6 % Beitrag abzüglich 15 % AG-Pauschale.
  // Unter 175 € gilt die Mindestbeitragsbemessungsgrundlage (§ 163 Abs. 8 SGB VI): Der volle Beitrag
  // wird aus 175 € berechnet, der Arbeitgeber trägt weiter nur 15 % des echten Verdienstes, den Rest der Minijobber.
  const RV_MIN_BASE = 175;
  const belowMinBase = !hasRvOptOut && earnings < RV_MIN_BASE;
  const anRv = hasRvOptOut
    ? 0
    : belowMinBase
      ? RV_MIN_BASE * config.beitragssatzRentenversicherung - earnings * config.minijobPauschaleRv
      : earnings * config.minijobRvEigenanteil;
  const netEarnings = earnings - anRv;

  // AG-Pauschalabgaben mit den Umlagesätzen der Minijob-Zentrale (2026: 13 + 15 + 2 + 0,8 + 0,22 + 0,15 = 31,17 %)
  const agRv = earnings * config.minijobPauschaleRv;
  const agKv = earnings * config.minijobPauschaleKv;
  const agTax = earnings * config.minijobPauschsteuer;
  const agUmlagen = earnings * (config.minijobUmlageU1 + config.minijobUmlageU2 + config.minijobInsolvenzgeldumlage);
  const totalAgCosts = earnings + agRv + agKv + agTax + agUmlagen;
  const agRate = config.minijobPauschaleKv + config.minijobPauschaleRv + config.minijobPauschsteuer
    + config.minijobUmlageU1 + config.minijobUmlageU2 + config.minijobInsolvenzgeldumlage;

  return {
    primary: {
      id: 'netEarnings',
      label: 'Nettoverdienst des Minijobbers',
      value: netEarnings,
      formattedValue: formatCurrency(netEarnings),
    },
    secondary: [
      { id: 'grossEarnings', label: 'Minijob-Verdienst (brutto)', value: earnings, formattedValue: formatCurrency(earnings) },
      { id: 'rvContribution', label: belowMinBase ? `RV-Eigenanteil (Mindestbemessung ${RV_MIN_BASE} €)` : `RV-Eigenanteil (${formatNumber(config.minijobRvEigenanteil * 100, 1)} %)`, value: anRv, formattedValue: formatCurrency(anRv) },
      { id: 'limit', label: 'Aktuelle Geringfügigkeitsgrenze', value: config.minijobGrenze, formattedValue: formatCurrency(config.minijobGrenze) },
      { id: 'agTotalCosts', label: 'Gesamtkosten für Arbeitgeber', value: totalAgCosts, formattedValue: formatCurrency(totalAgCosts) },
      { id: 'agLumpSum', label: `AG-Pauschalabgaben (${formatNumber(agRate * 100, 2)} %)`, value: totalAgCosts - earnings, formattedValue: formatCurrency(totalAgCosts - earnings) },
    ],
  };
}

// ==========================================
// 10. MIDIJOB-RECHNER (ÜBERGANGSBEREICH § 20 SGB IV)
// ==========================================

export interface UebergangsbereichResult {
  /** Beitragspflichtige Einnahme für den Gesamtsozialversicherungsbeitrag (§ 20 Abs. 2a Satz 1 SGB IV) */
  beGesamt: number;
  /** Beitragspflichtige Einnahme für den Arbeitnehmeranteil (§ 20 Abs. 2a Satz 4 SGB IV) */
  beArbeitnehmer: number;
  /** Arbeitnehmeranteil KV (inkl. ½ durchschnittlicher Zusatzbeitrag), PV (ohne Kinderlosenzuschlag), RV, ALV */
  anBeitrag: number;
  /** Gesamtbeitrag auf beGesamt */
  gesamtBeitrag: number;
  /** Arbeitgeberanteil = Gesamtbeitrag − Arbeitnehmeranteil */
  agBeitrag: number;
}

/**
 * Beitragsberechnung im Übergangsbereich nach § 20 Abs. 2a SGB IV (Fassung seit 01.01.2023).
 * G = Geringfügigkeitsgrenze, OG = 2.000 €, AE = Arbeitsentgelt:
 *   BE gesamt = F × G + ([OG ÷ (OG − G)] − [G ÷ (OG − G)] × F) × (AE − G)
 *   BE AN     = [OG ÷ (OG − G)] × (AE − G)
 * Ungerundete Werte; die Entgeltabrechnung rundet je Versicherungszweig auf Cent.
 */
export function computeUebergangsbereich(gross: number, config: TaxYearConfig): UebergangsbereichResult {
  const G = config.minijobGrenze;
  const OG = config.midijobObergrenze;
  const F = config.midijobFaktorF;
  const ae = Math.min(OG, Math.max(G, gross));

  const beGesamt = F * G + (OG / (OG - G) - (G / (OG - G)) * F) * (ae - G);
  const beArbeitnehmer = (OG / (OG - G)) * (ae - G);

  const fullRate = config.beitragssatzRentenversicherung + config.beitragssatzArbeitslosenversicherung
    + config.beitragssatzKrankenversicherungAllgemein + config.zusatzbeitragKrankenversicherungDurchschnitt
    + config.beitragssatzPflegeversicherung;
  const anBeitrag = beArbeitnehmer * (fullRate / 2);
  const gesamtBeitrag = beGesamt * fullRate;

  return { beGesamt, beArbeitnehmer, anBeitrag, gesamtBeitrag, agBeitrag: gesamtBeitrag - anBeitrag };
}

export function calculateMidijob(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);
  const rawInput = inputs.earnings !== undefined ? inputs.earnings : inputs.monthlyGross;
  const rawEarnings = rawInput !== undefined && rawInput !== '' && !isNaN(Number(rawInput))
    ? Number(rawInput)
    : 1200;

  if (rawEarnings <= 0) {
    return {
      primary: {
        id: 'netEarnings',
        label: 'Netto-Verdienst im Midijob',
        value: 0,
        formattedValue: formatCurrency(0),
      },
      secondary: [
        { id: 'gross', label: 'Midijob-Bruttogehalt', value: 0, formattedValue: formatCurrency(0) },
        { id: 'anSocial', label: 'Ermäßigte Sozialabgaben (AN)', value: 0, formattedValue: formatCurrency(0) },
        { id: 'monthlyLSt', label: 'Lohnsteuer', value: 0, formattedValue: formatCurrency(0) },
        { id: 'reducedBase', label: 'Beitragspflichtige Einnahme Arbeitnehmer (§ 20 Abs. 2a SGB IV)', value: 0, formattedValue: formatCurrency(0) },
        { id: 'effectiveRate', label: 'Effektiver Sozialabgabensatz', value: 0, formattedValue: '0 %' },
        { id: 'fullRVPension', label: 'Voller Rentenanspruch trotz reduzierter Beiträge', value: 0, formattedValue: '0 € Verdienst' },
      ],
      summaryText: 'Bei 0 € Verdienst fallen keine Sozialabgaben oder Steuern an.',
    };
  }

  const gross = Math.max(config.minijobGrenze + 0.01, Math.min(config.midijobObergrenze, rawEarnings));

  // Übergangsbereich nach § 20 Abs. 2a SGB IV: Arbeitnehmeranteil auf die reduzierte beitragspflichtige Einnahme
  const { beArbeitnehmer: reducedBase } = computeUebergangsbereich(gross, config);

  // Arbeitnehmerwerte aus dem Brutto-Netto-Rechner: Übergangsbereich in der SV (inkl. Kinderlosenzuschlag),
  // Lohnsteuer nach PAP vom vollen Arbeitslohn (der Übergangsbereich ist steuerlich unbeachtlich).
  const bn = calculateBruttoNetto({
    taxYear,
    grossSalary: gross,
    period: 'month',
    taxClass: inputs.taxClass ?? '1',
    children: inputs.children ?? '0',
    age: inputs.age ?? 30,
    churchTax: inputs.churchTax ?? 'no',
    federalState: inputs.federalState ?? 'other',
    healthInsuranceType: 'statutory',
    kvZusatzbeitrag: inputs.kvZusatzbeitrag ?? config.zusatzbeitragKrankenversicherungDurchschnitt * 100,
    showEmployerShare: true,
  });
  const bnValue = (id: string) => Number(bn.secondary?.find((s) => s.id === id)?.value ?? 0);
  const anSocial = bnValue('socialTotal');
  const monthlyLSt = bnValue('lohnsteuer') + bnValue('solz') + bnValue('kirchensteuer');
  const agSocial = bnValue('agSocialTotal');

  const netEarnings = Math.max(0, Number(bn.primary.value) || 0);
  const effectiveSocialRate = (anSocial / gross) * 100;

  return {
    primary: {
      id: 'netEarnings',
      label: 'Netto-Verdienst im Midijob',
      value: netEarnings,
      formattedValue: formatCurrency(netEarnings),
    },
    secondary: [
      { id: 'gross', label: 'Midijob-Bruttogehalt', value: gross, formattedValue: formatCurrency(gross) },
      { id: 'anSocial', label: 'Ermäßigte Sozialabgaben (AN)', value: anSocial, formattedValue: formatCurrency(anSocial) },
      { id: 'monthlyLSt', label: 'Lohnsteuer (inkl. Soli und Kirchensteuer)', value: monthlyLSt, formattedValue: formatCurrency(monthlyLSt) },
      { id: 'reducedBase', label: 'Beitragspflichtige Einnahme Arbeitnehmer (§ 20 Abs. 2a SGB IV)', value: reducedBase, formattedValue: formatCurrency(reducedBase) },
      { id: 'effectiveRate', label: 'Effektiver Sozialabgabensatz', value: effectiveSocialRate, formattedValue: formatPercent(effectiveSocialRate) },
      { id: 'agSocial', label: 'Sozialabgaben des Arbeitgebers', value: agSocial, formattedValue: formatCurrency(agSocial) },
      { id: 'fullRVPension', label: 'Voller Rentenanspruch trotz reduzierter Beiträge', value: 100, formattedValue: 'Ja (100 % Rentenanspruch)' },
    ],
  };
}

// ==========================================
// 11. BONUS-NETTO-RECHNER (SONSTIGE BEZÜGE)
// ==========================================
export function calculateBonusNetto(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);

  const rawRegular = inputs.regularGrossYear !== undefined ? inputs.regularGrossYear : inputs.regularGross;
  const regularGrossYear = rawRegular !== undefined && rawRegular !== '' && !isNaN(Number(rawRegular))
    ? Math.max(0, Number(rawRegular))
    : 50000;
  const rawBonus = inputs.bonus !== undefined ? inputs.bonus : inputs.bonusGross;
  const bonus = rawBonus !== undefined && rawBonus !== '' && !isNaN(Number(rawBonus))
    ? Math.max(0, Number(rawBonus))
    : 5000;

  if (bonus <= 0) {
    return {
      primary: {
        id: 'netBonus',
        label: 'Netto-Auszahlung der Einmalzahlung',
        value: 0,
        formattedValue: formatCurrency(0),
      },
      secondary: [
        { id: 'bonusGross', label: 'Brutto-Einmalzahlung', value: 0, formattedValue: formatCurrency(0) },
        { id: 'taxOnBonus', label: 'Steuern auf Einmalzahlung', value: 0, formattedValue: formatCurrency(0) },
        { id: 'svOnBonus', label: 'Sozialabgaben auf Einmalzahlung', value: 0, formattedValue: formatCurrency(0) },
        { id: 'deductionPercentage', label: 'Gesamtabzugsquote vom Bonus', value: 0, formattedValue: '0 %' },
      ],
      summaryText: 'Bei 0 € Einmalzahlung fällt kein Bonusabzug an.',
    };
  }

  // Sonstiger Bezug wie in der Lohnabrechnung (§ 39b Abs. 3 EStG): Jahreswerte mit und ohne Bonus vergleichen.
  // Lohnsteuer (PAP inkl. Vorsorgepauschale), Soli, Kirchensteuer und alle vier Sozialversicherungen
  // kommen aus dem Brutto-Netto-Rechner; die Beitragsbemessungsgrenzen wirken über das Jahresentgelt.
  const bnInputs = {
    taxYear,
    period: 'year',
    taxClass: inputs.taxClass ?? '1',
    children: inputs.children ?? '0',
    age: inputs.age ?? 30,
    churchTax: inputs.churchTax ?? 'no',
    federalState: inputs.federalState ?? 'other',
    healthInsuranceType: inputs.healthInsuranceType ?? 'statutory',
    pkvMonthly: inputs.pkvMonthly ?? 0,
    kvZusatzbeitrag: inputs.kvZusatzbeitrag ?? config.zusatzbeitragKrankenversicherungDurchschnitt * 100,
  };
  const without = calculateBruttoNetto({ ...bnInputs, grossSalary: regularGrossYear });
  const withBonus = calculateBruttoNetto({ ...bnInputs, grossSalary: regularGrossYear + bonus });
  const bnValue = (r: CalculationResult, id: string) => Number(r.secondary?.find((s) => s.id === id)?.value ?? 0);
  const netBonus = Math.max(0, bnValue(withBonus, 'annualNet') - bnValue(without, 'annualNet'));
  const svOnBonus = (bnValue(withBonus, 'socialTotal') - bnValue(without, 'socialTotal')) * 12;
  const taxOnBonus = bonus - netBonus - svOnBonus;

  const totalDeductionsOnBonus = taxOnBonus + svOnBonus;
  const deductionPercentage = bonus > 0 ? (totalDeductionsOnBonus / bonus) * 100 : 0;

  return {
    primary: {
      id: 'netBonus',
      label: 'Auszahlung (Netto-Bonus)',
      value: netBonus,
      formattedValue: formatCurrency(netBonus),
    },
    secondary: [
      { id: 'grossBonus', label: 'Brutto-Bonus / Einmalzahlung', value: bonus, formattedValue: formatCurrency(bonus) },
      { id: 'taxOnBonus', label: 'Steuer auf Einmalzahlung', value: taxOnBonus, formattedValue: formatCurrency(taxOnBonus) },
      { id: 'svOnBonus', label: 'Sozialabgaben auf Einmalzahlung', value: svOnBonus, formattedValue: formatCurrency(svOnBonus) },
      { id: 'deductionPercentage', label: 'Gesamtabzugsquote vom Bonus', value: deductionPercentage, formattedValue: formatPercent(deductionPercentage) },
    ],
  };
}

// ==========================================
// 12. ABFINDUNGSRECHNER (FÜNFTELREGELUNG § 34 EStG)
// ==========================================
export function calculateAbfindung(inputs: Record<string, any>): CalculationResult {
  const taxYear = inputs.taxYear || currentTaxYear();
  const config = getTaxConfig(taxYear);

  const parsedIncome = readNumberInput(inputs.regularIncome);
  const parsedAbfindung = readNumberInput(inputs.abfindung);
  if (parsedIncome === null || !Number.isFinite(parsedIncome) || parsedAbfindung === null || !Number.isFinite(parsedAbfindung)) {
    return {
      primary: { id: 'netAbfindung', label: 'Netto-Abfindung (nach Fünftelregelung)', value: 0, formattedValue: '-' },
      error: 'Bitte geben Sie Ihr reguläres Jahreseinkommen (zvE, 0 € ist möglich) und die Höhe der Abfindung ein.',
    };
  }
  const regularIncome = Math.max(0, parsedIncome);
  const abfindung = Math.max(0, parsedAbfindung);

  // 1. Reguläre Steuer ohne Abfindung
  const estWithout = computeEStSingle(regularIncome, config);

  // 2. Steuer mit 1/5 der Abfindung (§ 34 Abs. 1 EStG)
  const estWithOneFifth = computeEStSingle(regularIncome + abfindung / 5, config);
  const diffOneFifth = estWithOneFifth - estWithout;

  // 3. Steuer auf die gesamte Abfindung nach Fünftelregelung
  const taxFuenftel = diffOneFifth * 5;
  const totalTaxWithPrivilege = estWithout + taxFuenftel;

  // 4. Vergleich: Reguläre Besteuerung ohne Fünftelregelung
  const estRegularTotal = computeEStSingle(regularIncome + abfindung, config);
  const taxRegularAbfindung = estRegularTotal - estWithout;
  const taxSavings = Math.max(0, taxRegularAbfindung - taxFuenftel);

  const netAbfindung = Math.max(0, abfindung - taxFuenftel);

  return {
    primary: {
      id: 'netAbfindung',
      label: 'Netto-Abfindung (nach Fünftelregelung)',
      value: netAbfindung,
      formattedValue: formatCurrency(netAbfindung),
    },
    secondary: [
      { id: 'grossAbfindung', label: 'Brutto-Abfindung', value: abfindung, formattedValue: formatCurrency(abfindung) },
      { id: 'taxFuenftel', label: 'Steuer auf Abfindung (Fünftelregelung)', value: taxFuenftel, formattedValue: formatCurrency(taxFuenftel) },
      { id: 'taxSavings', label: 'Steuerersparnis durch Fünftelregelung', value: taxSavings, formattedValue: formatCurrency(taxSavings) },
      { id: 'taxRegular', label: 'Steuer ohne Fünftelregelung (Vergleich)', value: taxRegularAbfindung, formattedValue: formatCurrency(taxRegularAbfindung) },
      { id: 'effectiveRate', label: 'Effektiver Steuersatz auf Abfindung', value: abfindung > 0 ? (taxFuenftel / abfindung) * 100 : 0, formattedValue: formatPercent(abfindung > 0 ? (taxFuenftel / abfindung) * 100 : 0) },
    ],
  };
}

// ==========================================
// 13. RENTEN-BRUTTO-NETTO-RECHNER
// ==========================================
export function getPensionTaxableRate(retirementYear: number): number {
  if (retirementYear <= 2005) return 0.50;
  if (retirementYear <= 2020) return 0.50 + (retirementYear - 2005) * 0.02;
  if (retirementYear === 2021) return 0.81;
  if (retirementYear === 2022) return 0.82;
  // Ab 2023: Wachstumschancengesetz +0,5 % pro Jahr
  return Math.min(1.0, 0.825 + (retirementYear - 2023) * 0.005);
}

export function calculateRenteBruttoNetto(inputs: Record<string, any>): CalculationResult {
  if (inputs.grossPension === undefined || inputs.grossPension === null || String(inputs.grossPension).trim() === '') {
    return {
      primary: { id: 'netPension', label: 'Monatliche Netto-Rente', value: 0, formattedValue: '-' },
      error: 'Bitte geben Sie Ihre monatliche Brutto-Altersrente ein.',
    };
  }
  const grossPension = parseFloat(inputs.grossPension);
  if (isNaN(grossPension) || grossPension < 0) {
    return {
      primary: { id: 'netPension', label: 'Monatliche Netto-Rente', value: 0, formattedValue: '-' },
      error: 'Die Brutto-Altersrente darf nicht negativ sein.',
    };
  }

  const retirementYear = Math.max(2005, Math.min(2040, parseInt(inputs.retirementYear || '2026', 10)));
  const config = getTaxConfig(inputs.taxYear || currentTaxYear());

  // Gesetzlicher Besteuerungsanteil nach amtlicher Kohortentabelle (§ 22 Nr. 1 Satz 3 Buchst. a Doppelbuchst. aa EStG)
  const taxableRate = getPensionTaxableRate(retirementYear);

  // Kassenindividueller Zusatzbeitrag der GKV (§ 242 SGB V, Halbtagung nach § 249a SGB V)
  // Gesetzlich amtlicher durchschnittlicher Zusatzbeitrag 2026: 2,9 % (Schätzerkreis/BMG)
  const rawZusatz = inputs.additionalHealthRate !== undefined && inputs.additionalHealthRate !== null && String(inputs.additionalHealthRate).trim() !== ''
    ? parseFloat(inputs.additionalHealthRate)
    : 2.9;
  const zusatz = isNaN(rawZusatz) || rawZusatz < 0 ? 2.9 : rawZusatz;
  // Allgemeiner Beitragssatz 14,6 % (7,3 % Rentneranteil nach § 249a SGB V) + halber Zusatzbeitrag
  const kvdrRate = 0.073 + (zusatz / 100) / 2;

  // Pflegeversicherungsbeitrag der Rentner (PVdR, § 55 SGB XI - allein vom Rentner zu tragen)
  // Gültige Sätze 2026: Regulär 3,60 %, Kinderlose ab 23 Jahren 4,20 % (inkl. 0,60 % Beitragszuschlag)
  // Gestaffelte Kinderabschläge für das 2. bis 5. Kind unter 25 Jahren (je -0,25 %)
  let pvdrRate = 0.036;
  const careOption = inputs.careInsuranceOption || (inputs.children === '0' || inputs.children === 0 ? 'childless' : '1_child');
  if (careOption === 'childless') {
    // 3,60 % Grundbeitrag + 0,60 % Kinderlosenzuschlag ab 23 Jahren (§ 55 Abs. 3 SGB XI) -> 4,20 %
    pvdrRate = 0.042;
  } else if (careOption === '1_child' || careOption === 'childless_exempt') {
    // 1 Kind (lebenslange Elterneigenschaft) oder vor 1940 geboren / unter 23 -> 3,60 %
    pvdrRate = 0.036;
  } else if (careOption === '2_children') {
    pvdrRate = 0.0335; // 3,60 % - 0,25 % Abschlag (§ 55 Abs. 3a SGB XI)
  } else if (careOption === '3_children') {
    pvdrRate = 0.0310; // 3,60 % - 0,50 % Abschlag
  } else if (careOption === '4_children') {
    pvdrRate = 0.0285; // 3,60 % - 0,75 % Abschlag
  } else if (careOption === '5_plus_children') {
    pvdrRate = 0.0260; // 3,60 % - 1,00 % Abschlag (maximaler Abschlag)
  }

  // Sonderfall 0 € Rente: ergibt exakt 0 €
  if (grossPension === 0) {
    return {
      primary: { id: 'netPension', label: 'Monatliche Netto-Rente (nach Steuern)', value: 0, formattedValue: '0,00 €', highlight: true },
      secondary: [
        { id: 'payoutAfterSocial', label: 'Rentenauszahlung (vor Steuern)', value: 0, formattedValue: '0,00 €' },
        { id: 'kvdr', label: 'Krankenversicherung der Rentner (KVdR)', value: 0, formattedValue: '0,00 €' },
        { id: 'pvdr', label: 'Pflegeversicherung (PVdR)', value: 0, formattedValue: '0,00 €' },
        { id: 'est', label: 'Voraussichtliche Einkommensteuer', value: 0, formattedValue: '0,00 €' },
        { id: 'taxablePortion', label: 'Besteuerungsanteil nach Renteneintritt', value: taxableRate * 100, formattedValue: formatPercent(taxableRate * 100, 1) },
      ],
      summaryText: `Bei einer Brutto-Altersrente von 0,00 € fallen weder Kranken- und Pflegeversicherungsbeiträge noch Einkommensteuer an.`,
    };
  }

  const annualGross = grossPension * 12;
  const taxableAnnualPension = annualGross * taxableRate;

  // 1. Sozialabgabenabzug (direkter Einbehalt durch die Deutsche Rentenversicherung)
  // Beiträge höchstens bis zur Beitragsbemessungsgrenze der Kranken- und Pflegeversicherung (§ 223 Abs. 3 SGB V)
  const kvPvBase = Math.min(grossPension, config.bbgKrankenversicherungMonat);
  const pvBase = Math.min(grossPension, config.bbgPflegeversicherungMonat);
  const monthlyKvdr = Math.round(kvPvBase * kvdrRate * 100) / 100;
  const monthlyPvdr = Math.round(pvBase * pvdrRate * 100) / 100;
  const monthlySocialDeductions = monthlyKvdr + monthlyPvdr;
  const payoutAfterSocial = Math.round(Math.max(0, grossPension - monthlySocialDeductions) * 100) / 100;

  // 2. Einkommensteuer auf steuerpflichtigen Rentenanteil (nach Abzug von Vorsorgeaufwendungen § 10 EStG,
  //    Werbungskosten-Pauschbetrag 102 € nach § 9a Satz 1 Nr. 3 EStG und Sonderausgaben-Pauschbetrag 36 € nach § 10c EStG)
  const taxableBase = Math.max(0, taxableAnnualPension - (monthlySocialDeductions * 12) - 102 - 36);
  const annualESt = computeEStSingle(taxableBase, config);
  const monthlyESt = Math.round((annualESt / 12) * 100) / 100;

  // 3. Verbleibendes Netto nach Steuern
  const monthlyNetPension = Math.round(Math.max(0, payoutAfterSocial - monthlyESt) * 100) / 100;

  const isEarlierCohort = retirementYear < 2026;
  const summaryText = `Bei einer Brutto-Altersrente von ${formatCurrency(grossPension)} und Renteneintritt im Jahr ${retirementYear} (gesetzlicher Besteuerungsanteil: ${formatPercent(taxableRate * 100, 1)}${isEarlierCohort ? ' [Näherung]' : ''}) überweist die Rentenversicherung nach Abzug der Kranken- (${formatCurrency(monthlyKvdr)}) und Pflegeversicherung (${formatCurrency(monthlyPvdr)}) monatlich ${formatCurrency(payoutAfterSocial)} (Rentenauszahlung vor Einkommensteuer) auf Ihr Konto. Unter Berücksichtigung der geschätzten Einkommensteuer (ca. ${formatCurrency(monthlyESt)}/Monat, nicht im Rentenabzug einbehalten) verbleibt ein kalkulatorisches Netto von ${formatCurrency(monthlyNetPension)}.`;

  return {
    primary: {
      id: 'netPension',
      label: 'Monatliche Netto-Rente (nach Steuern)',
      value: monthlyNetPension,
      formattedValue: formatCurrency(monthlyNetPension),
      highlight: true,
      helpText: 'Kalkulatorisches Netto nach geschätzter jährlicher Einkommensteuer (wird nicht direkt von der Rente einbehalten).',
    },
    secondary: [
      { id: 'payoutAfterSocial', label: 'Rentenauszahlung vor Einkommensteuer', value: payoutAfterSocial, formattedValue: formatCurrency(payoutAfterSocial) },
      { id: 'kvdr', label: `KVdR (${formatPercent(kvdrRate * 100, 2)}, inkl. halbem Zusatzbeitrag)`, value: monthlyKvdr, formattedValue: formatCurrency(monthlyKvdr) },
      { id: 'pvdr', label: `PVdR (${formatPercent(pvdrRate * 100, 2)} nach § 55 SGB XI)`, value: monthlyPvdr, formattedValue: formatCurrency(monthlyPvdr) },
      { id: 'est', label: 'Voraussichtliche Einkommensteuer (monatlich geschätzt)', value: monthlyESt, formattedValue: formatCurrency(monthlyESt) },
      { id: 'taxablePortion', label: isEarlierCohort ? 'Gesetzlicher Besteuerungsanteil (Näherung für frühere Kohorte)' : 'Gesetzlicher Besteuerungsanteil (§ 22 EStG Kohorte 2026)', value: taxableRate * 100, formattedValue: formatPercent(taxableRate * 100, 1) },
    ],
    summaryText,
  };
}

// ==========================================
// 14. MWST-RECHNER (BRUTTO/NETTO)
// ==========================================
export function calculateMwSt(inputs: Record<string, any>): CalculationResult {
  const amount = inputs.amount !== undefined && inputs.amount !== '' && !isNaN(Number(inputs.amount))
    ? Math.max(0, Number(inputs.amount))
    : 100;
  const mode = inputs.mode || 'netToGross'; // 'netToGross' oder 'grossToNet'
  const taxRate = Number(inputs.rate || 19);

  let net = 0;
  let gross = 0;
  let tax = 0;

  if (mode === 'netToGross') {
    net = amount;
    tax = net * (taxRate / 100);
    gross = net + tax;
  } else {
    gross = amount;
    net = gross / (1 + taxRate / 100);
    tax = gross - net;
  }

  return {
    primary: {
      id: 'resultAmount',
      label: mode === 'netToGross' ? 'Bruttobetrag (inkl. MwSt)' : 'Nettobetrag (ohne MwSt)',
      value: mode === 'netToGross' ? gross : net,
      formattedValue: formatCurrency(mode === 'netToGross' ? gross : net),
    },
    secondary: [
      { id: 'taxAmount', label: `Mehrwertsteuerbetrag (${taxRate} %)`, value: tax, formattedValue: formatCurrency(tax) },
      { id: 'netAmount', label: 'Nettobetrag', value: net, formattedValue: formatCurrency(net) },
      { id: 'grossAmount', label: 'Bruttobetrag', value: gross, formattedValue: formatCurrency(gross) },
    ],
  };
}

// ==========================================
// 15. GEWERBESTEUERRECHNER
// ==========================================
export function calculateGewerbesteuer(inputs: Record<string, any>): CalculationResult {
  const legalForm = inputs.legalForm || 'einzelunternehmen';
  const rawErtrag = parseFloat(inputs.gewerbeertrag);
  const rawHebesatz = parseFloat(inputs.hebesatz);

  if (isNaN(rawErtrag)) {
    return {
      primary: { id: 'gewerbesteuer', label: 'Voraussichtliche Gewerbesteuer', value: 0, formattedValue: '-' },
      error: 'Bitte geben Sie einen gültigen Gewerbeertrag ein.',
    };
  }

  const ertrag = Math.max(0, rawErtrag);
  const hebesatz = !isNaN(rawHebesatz) && rawHebesatz > 0 ? rawHebesatz : 400;

  // 1. Abrundung auf volle 100 Euro (§ 11 Abs. 1 Satz 3 GewStG)
  const roundedErtrag = Math.floor(ertrag / 100) * 100;

  // 2. Gesetzlicher Freibetrag (§ 11 Abs. 1 GewStG)
  let freibetrag = 0;
  let legalFormLabel = 'Einzelunternehmen / natürliche Person';
  if (legalForm === 'einzelunternehmen') {
    freibetrag = 24500;
    legalFormLabel = 'Einzelunternehmen / natürliche Person';
  } else if (legalForm === 'personengesellschaft') {
    freibetrag = 24500;
    legalFormLabel = 'Personengesellschaft (GbR, OHG, KG, GmbH & Co. KG)';
  } else if (legalForm === 'kapitalgesellschaft') {
    freibetrag = 0;
    legalFormLabel = 'Kapitalgesellschaft (GmbH, UG haftungsbeschränkt, AG)';
  } else if (legalForm === 'sonstige') {
    freibetrag = 5000;
    legalFormLabel = 'Verein / sonstige juristische Person (§ 11 Abs. 1 Satz 3 Nr. 2 GewStG)';
  }

  // 3. Gekürzter Gewerbeertrag (mindestens 0)
  const taxableErtrag = Math.max(0, roundedErtrag - freibetrag);

  // 4. Steuermesszahl 3,5 % (§ 11 Abs. 2 GewStG)
  const steuermesszahl = 0.035;

  // 5. Steuermessbetrag (§ 14 GewStG)
  const steuermessbetrag = Math.round((taxableErtrag * steuermesszahl) * 100) / 100;

  // 6. Gewerbesteuer = Steuermessbetrag × Hebesatz / 100 (§ 16 GewStG)
  const gewerbesteuer = Math.round((steuermessbetrag * (hebesatz / 100)) * 100) / 100;

  // 7. Effektiver Gewerbesteuersatz auf den Gewerbeertrag
  const effectiveRate = ertrag > 0 ? (gewerbesteuer / ertrag) * 100 : 0;

  // 8. § 35 EStG Anrechnungspotenzial (nur für Personenunternehmen)
  const isPersonenUnternehmen = legalForm === 'einzelunternehmen' || legalForm === 'personengesellschaft';
  const maxEstCredit = isPersonenUnternehmen ? Math.min(gewerbesteuer, steuermessbetrag * 4.0) : 0;

  // Warnings
  let warningMessage: string | undefined;
  if (hebesatz < 200) {
    warningMessage = `Gesetzlicher Mindesthebesatz unterschritten: Nach § 16 Abs. 4 Satz 2 GewStG muss der Hebesatz mindestens 200 % betragen (eingegeben: ${hebesatz} %).`;
  }

  const secondary: ResultItem[] = [
    {
      id: 'gewerbeertragRaw',
      label: 'Eingegebener Gewerbeertrag',
      value: ertrag,
      formattedValue: formatCurrency(ertrag),
    },
    {
      id: 'gewerbeertragRounded',
      label: 'Abgerundeter Gewerbeertrag (§ 11 GewStG)',
      value: roundedErtrag,
      formattedValue: `${formatCurrency(roundedErtrag)} (auf volle 100 €)`,
    },
    {
      id: 'freibetrag',
      label: `Freibetrag (${legalForm === 'kapitalgesellschaft' ? 'Kein Freibetrag für Kapitalgesellschaften' : '§ 11 Abs. 1 GewStG'})`,
      value: freibetrag,
      formattedValue: formatCurrency(freibetrag),
    },
    {
      id: 'taxableErtrag',
      label: 'Steuerpflichtiger Gewerbeertrag',
      value: taxableErtrag,
      formattedValue: formatCurrency(taxableErtrag),
    },
    {
      id: 'steuermessbetrag',
      label: 'Steuermessbetrag (3,5 % Steuermesszahl)',
      value: steuermessbetrag,
      formattedValue: formatCurrency(steuermessbetrag),
    },
    {
      id: 'hebesatz',
      label: 'Kommunaler Hebesatz',
      value: hebesatz,
      formattedValue: `${formatNumber(hebesatz, 1)} %`,
    },
    {
      id: 'effectiveRate',
      label: 'Effektive Gewerbesteuer-Belastung',
      value: effectiveRate,
      formattedValue: formatPercent(effectiveRate, 2),
    },
  ];

  if (isPersonenUnternehmen) {
    secondary.push({
      id: 'estCreditPotential',
      label: 'Max. Ermäßigungspotenzial Einkommensteuer (§ 35 EStG)',
      value: maxEstCredit,
      formattedValue: `${formatCurrency(maxEstCredit)} (max. 4,0 × Messbetrag)`,
      helpText: 'Gilt nur für die persönliche Einkommensteuer der Gesellschafter/Inhaber. Mindert nicht die Zahllast gegenüber der Gemeinde.',
    });
  }

  let summaryText = `Für ${legalFormLabel} mit einem Gewerbeertrag von ${formatCurrency(ertrag)} (abgerundet: ${formatCurrency(roundedErtrag)}) beträgt die Gewerbesteuer beim Hebesatz von ${formatNumber(hebesatz, 1)} % voraussichtlich ${formatCurrency(gewerbesteuer)}.`;
  if (freibetrag > 0 && roundedErtrag <= freibetrag) {
    summaryText += ` Durch den Freibetrag von ${formatCurrency(freibetrag)} fällt keine Gewerbesteuer an (Steuermessbetrag: 0,00 €).`;
  } else if (freibetrag > 0) {
    summaryText += ` Nach Abzug des Freibetrags von ${formatCurrency(freibetrag)} verbleiben ${formatCurrency(taxableErtrag)} als Bemessungsgrundlage (Steuermessbetrag: ${formatCurrency(steuermessbetrag)}).`;
  } else {
    summaryText += ` Für Kapitalgesellschaften gewährt das GewStG keinen Freibetrag; der volle abgerundete Gewerbeertrag (${formatCurrency(roundedErtrag)}) wird mit 3,5 % besteuert (Steuermessbetrag: ${formatCurrency(steuermessbetrag)}).`;
  }

  return {
    primary: {
      id: 'gewerbesteuer',
      label: 'Voraussichtliche Gewerbesteuer',
      value: gewerbesteuer,
      formattedValue: formatCurrency(gewerbesteuer),
      highlight: true,
    },
    secondary,
    summaryText,
    warning: warningMessage,
  };
}
