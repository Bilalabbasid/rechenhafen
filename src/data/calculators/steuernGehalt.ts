import { CalculatorDefinition, CalculationResult } from '@/types/calculator';
import { currentTaxYear } from '@/data/regulated/tax';
import { getMinijobPeriod, getMinijobPeriodByYear } from '@/data/regulated/minijob';
import {
  calculateBruttoNetto,
  calculateNettoBrutto,
  calculateEinkommensteuer,
  calculateGrenzsteuersatz,
  calculateSolidaritaetszuschlag,
  calculateKirchensteuer,
  calculateSozialabgaben,
  calculateArbeitgeberkosten,
  calculateMinijob,
  calculateMidijob,
  calculateBonusNetto,
  calculateAbfindung,
  calculateRenteBruttoNetto,
  calculateMwSt,
  calculateGewerbesteuer,
} from '@/lib/calculators/steuernGehalt';
import { formatCurrency, formatNumber } from '@/lib/formatters';

// Stundenlohn- und Werkstudent-Beispiele: mit derselben Funktion berechnet wie das Rechnerergebnis.
const BN_DEFAULTS = { taxYear: '2026', taxClass: '1', children: '0', age: 30, federalState: 'other', churchTax: 'no', healthInsuranceType: 'statutory', kvZusatzbeitrag: 2.9 };
function bnExample(inputs: Record<string, any>) {
  const r = calculateBruttoNetto({ ...BN_DEFAULTS, ...inputs });
  const find = (id: string) => r.secondary?.find((x) => x.id === id);
  return { gross: find('monthlyGross')?.formattedValue ?? '', net: r.primary.formattedValue ?? '', perHour: find('hourlyNet')?.formattedValue ?? '' };
}
const BN_HOUR: Record<number, ReturnType<typeof bnExample>> = Object.fromEntries(
  [13.9, 15, 18, 20, 25].map((h) => [h, bnExample({ grossSalary: h, period: 'hour', weeklyHours: 40 })]),
);
const BN_WS: Record<number, ReturnType<typeof bnExample>> = Object.fromEntries(
  [800, 1200, 1600, 2000, 2500].map((g) => [g, bnExample({ grossSalary: g, period: 'month', employmentType: 'werkstudent', age: 22 })]),
);
// Höchstes Monatsbrutto (in 10-€-Schritten), bei dem ein Werkstudent in Steuerklasse 1 keine Lohnsteuer zahlt.
const WS_TAXFREE_UP_TO = (() => {
  let last = 0;
  for (let g = 610; g <= 2500; g += 10) {
    const r = calculateBruttoNetto({ ...BN_DEFAULTS, age: 22, grossSalary: g, period: 'month', employmentType: 'werkstudent' });
    if (Number(r.secondary?.find((x) => x.id === 'lohnsteuer')?.value ?? 1) === 0) last = g;
    else break;
  }
  return formatCurrency(last).replace(',00', '');
})();
function bnDetail(inputs: Record<string, any>) {
  const full = { ...BN_DEFAULTS, ...inputs };
  const r = calculateBruttoNetto(full);
  const f = (id: string) => r.secondary?.find((x) => x.id === id)?.formattedValue ?? '';
  return {
    inputs: full,
    net: r.primary.formattedValue ?? '',
    gross: f('monthlyGross'), perHour: f('hourlyNet'),
    social: f('socialTotal'), rv: f('rentenversicherung'), av: f('arbeitslosenversicherung'), kv: f('krankenversicherung'), pv: f('pflegeversicherung'),
    lst: f('lohnsteuer'), solz: f('solidaritaetszuschlag') || f('solz'),
    vsp: formatCurrency(Number(r.taxDetails?.vorsorgepauschale ?? 0)).replace(',00', ''),
    agKv: f('agKrankenversicherung'), agPv: f('agPflegeversicherung'), agRv: f('agRentenversicherung'), agAv: f('agArbeitslosenversicherung'),
    agSocial: f('agSocialTotal'), umlagen: f('agUmlagen'), employerTotal: f('employerTotal'), employerTotalYear: f('employerTotalYear'),
  };
}
const BN_EX = {
  main: bnDetail({ grossSalary: 3800, period: 'month' }),
  y2025: bnDetail({ grossSalary: 3800, period: 'month', taxYear: '2025', kvZusatzbeitrag: 2.5 }),
  employer: bnDetail({ grossSalary: 3800, period: 'month', showEmployerShare: true }),
  sachsen: bnDetail({ grossSalary: 4000, period: 'month', taxClass: '4', children: '3', age: 38, federalState: 'sachsen' }),
  hourly: bnDetail({ grossSalary: 15, period: 'hour', weeklyHours: 40 }),
  werkstudent: bnDetail({ grossSalary: 1200, period: 'month', employmentType: 'werkstudent', age: 22 }),
};
const STUNDENLOHN_TABLE =
  'Beispiele für 40 Wochenstunden, Steuerklasse 1, keine Kinder (2026):\n' +
  [13.9, 15, 18, 20, 25].map((h) => `- **${formatCurrency(h)} pro Stunde:** ${BN_HOUR[h].gross} brutto → ${BN_HOUR[h].net} netto im Monat (${BN_HOUR[h].perHour} netto pro Stunde)`).join('\n');
const WERKSTUDENT_TABLE =
  'Beispiele Werkstudent, Steuerklasse 1 (2026):\n' +
  [800, 1200, 1600, 2000, 2500].map((g) => `- **${BN_WS[g].gross} brutto:** ${BN_WS[g].net} netto`).join('\n');

// Beispiele für Netto-Brutto-, Grenzsteuersatz-, Midijob- und Bonus-Rechner: mit derselben Funktion berechnet wie das Ergebnis.
const findSec = (r: CalculationResult, id: string) => r.secondary?.find((x) => x.id === id);
const NB_EX = calculateNettoBrutto({ desiredNet: 2500, period: 'month', taxClass: '1', taxYear: '2026' });
const GS_EX = calculateGrenzsteuersatz({ taxableIncome: 50000, taxYear: '2026', tariffType: 'single' });
const GS_RAISE = [3000, 4500, 6500].map((g) => {
  const before = Number(calculateBruttoNetto({ ...BN_DEFAULTS, grossSalary: g, period: 'month' }).primary.value);
  const after = Number(calculateBruttoNetto({ ...BN_DEFAULTS, grossSalary: g + 100, period: 'month' }).primary.value);
  return { g, keep: after - before };
});
const MIDI_EX = calculateMidijob({ earnings: 1200, taxYear: '2026' });
const BONUS_EX = calculateBonusNetto({ regularGrossYear: 48000, bonus: 4000, taxYear: '2026' });

// Abfindungsrechner: Beispiele und Tabelle werden mit derselben Funktion erzeugt wie das Rechnerergebnis.
function abfindungSecondary(r: ReturnType<typeof calculateAbfindung>, id: string): number {
  return (r.secondary?.find((x) => x.id === id)?.value as number) ?? 0;
}

function buildAbfindungWorkedExample() {
  const r = calculateAbfindung({ regularIncome: 45000, abfindung: 35000, taxYear: '2026' });
  return {
    title: 'Beispiel: 35.000 € Abfindung bei 45.000 € Jahreseinkommen (2026)',
    description: `Ohne Fünftelregelung würde die Abfindung rund ${formatCurrency(abfindungSecondary(r, 'taxRegular'))} Einkommensteuer kosten. Mit Fünftelregelung sind es ${formatCurrency(abfindungSecondary(r, 'taxFuenftel'))} – eine Ersparnis von ${formatCurrency(abfindungSecondary(r, 'taxSavings'))}.`,
    inputs: { regularIncome: 45000, abfindung: 35000, taxYear: '2026' },
    resultSummary: `${r.primary.formattedValue} Netto-Abfindung (${formatCurrency(abfindungSecondary(r, 'taxSavings'))} Steuerersparnis)`,
  };
}

function buildAbfindungQuickReference(): string {
  const income = 45000;
  const rows = [10000, 20000, 30000, 40000, 50000]
    .map((a) => {
      const r = calculateAbfindung({ regularIncome: income, abfindung: a, taxYear: '2026' });
      return `| ${formatNumber(a, 0)} € | ${formatCurrency(abfindungSecondary(r, 'taxFuenftel'))} | ${formatCurrency(abfindungSecondary(r, 'taxSavings'))} | ${r.primary.formattedValue} |`;
    })
    .join('\n');
  return [
    `Beispiele für ein zu versteuerndes Jahreseinkommen von ${formatNumber(income, 0)} € ohne Abfindung (Grundtarif 2026, ohne Solidaritätszuschlag und Kirchensteuer):`,
    `| Brutto-Abfindung | Steuer mit Fünftelregelung | Ersparnis | Netto-Abfindung |\n| --- | --- | --- | --- |\n${rows}`,
    'Ihr Ergebnis hängt vor allem vom regulären Einkommen im Auszahlungsjahr ab – tragen Sie oben Ihre eigenen Werte ein. Seit 2025 wird die Fünftelregelung nicht mehr beim Lohnsteuerabzug durch den Arbeitgeber berücksichtigt, sondern erst mit der Einkommensteuererklärung.',
  ].join('\n\n');
}

// Renten-Brutto-Netto-Rechner: Beispielwerte mit derselben Funktion wie das Rechnerergebnis.
const RB_INPUTS = { grossPension: 1800, retirementYear: '2026', additionalHealthRate: 2.9, careInsuranceOption: '1_child' };
const RB_EX = calculateRenteBruttoNetto(RB_INPUTS);
const RB_EX_CHILDLESS = calculateRenteBruttoNetto({ ...RB_INPUTS, careInsuranceOption: 'childless' });
const rbSec = (r: CalculationResult, id: string) => String(findSec(r, id)?.formattedValue ?? '');

export const STEUERN_GEHALT_CALCULATORS: CalculatorDefinition[] = [
  // 1. BRUTTO-NETTO-RECHNER
  {
    id: 'brutto-netto-rechner',
    slug: 'brutto-netto-rechner',
    name: 'Brutto-Netto-Rechner (Gehaltsrechner Deutschland)',
    shortName: 'Brutto-Netto-Rechner',
    category: 'steuern-gehalt',
    subcategory: 'Gehalt & Lohn',
    metaTitle: 'Brutto-Netto-Rechner 2027: Gehalt, Stundenlohn, Werkstudent',
    metaDescription: 'Brutto-Netto-Rechner 2027 und 2026 kostenlos: Netto aus Gehalt oder Stundenlohn, auch für Werkstudenten und Midijobs – mit Lohnsteuer und Sozialabgaben.',
    h1: 'Brutto-Netto-Rechner 2027: Nettogehalt berechnen – auch für Stundenlohn und Werkstudenten',
    shortDescription: 'Berechnet Ihr Nettogehalt nach Steuerklasse und zeigt jede Sozialabgabe einzeln: Kranken- und Pflegeversicherung mit Zusatzbeitrag und Kinderzuschlag, Renten- und Arbeitslosenversicherung. Auf Wunsch mit Arbeitgeberanteil und Arbeitgeber-Gesamtkosten.',
    searchKeywords: [
      'brutto netto rechner',
      'gehaltsrechner',
      'nettolohnrechner',
      'lohnrechner',
      'gehalt berechnen 2026',
      'wie viel netto bleibt vom brutto',
      'sozialabgaben rechner',
      'sozialversicherungsbeiträge 2026 berechnen',
      'arbeitgeberanteil sozialversicherung berechnen',
      'krankenversicherung arbeitnehmer anteil',
      'kinderlosenzuschlag pflegeversicherung',
      'kirchensteuer rechner',
      'netto gehaltsrechner',
      'gehalt netto rechner',
      'brutto netto rechner stundenlohn',
      'stundenlohn netto rechner',
      'netto stundenlohn berechnen',
      'brutto netto rechner werkstudent',
      'werkstudent netto rechner',
      'brutto netto werkstudent',
      'midijob brutto netto',
    ],
    inputs: [
      {
        id: 'taxYear',
        label: 'Abrechnungsjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027 (ab 1. Januar)' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025 (Vorjahr)' },
        ],
      },
      {
        id: 'grossSalary',
        label: 'Bruttogehalt',
        type: 'number',
        defaultValue: 3800,
        min: 100,
        step: 50,
        unit: '€',
        conditionalLabels: [{ condition: { field: 'period', value: 'hour' }, label: 'Stundenlohn brutto', unit: '€/h' }],
        convertOnChange: { field: 'period', factors: { month: 1, year: 12, hour: 3 / 520 }, decimals: 2 },
      },
      {
        id: 'period',
        label: 'Abrechnungszeitraum',
        type: 'select',
        defaultValue: 'month',
        options: [
          { value: 'month', label: 'Monatlich' },
          { value: 'year', label: 'Jährlich' },
          { value: 'hour', label: 'Stundenlohn' },
        ],
      },
      {
        id: 'weeklyHours',
        label: 'Wochenstunden',
        type: 'number',
        defaultValue: 40,
        min: 1,
        max: 80,
        step: 0.5,
        unit: 'h',
        helpText: 'Vertragliche Arbeitszeit pro Woche. Der Monat wird wie in der Lohnabrechnung mit 13/3 ≈ 4,33 Wochen gerechnet.',
        dependsOn: { field: 'period', value: 'hour' },
      },
      {
        id: 'employmentType',
        label: 'Beschäftigung',
        type: 'select',
        defaultValue: 'standard',
        options: [
          { value: 'standard', label: 'Arbeitnehmer (regulär)' },
          { value: 'werkstudent', label: 'Werkstudent (im Semester max. 20 Std./Woche)' },
        ],
        helpText: 'Werkstudenten zahlen nur Rentenversicherung, keine Kranken-, Pflege- und Arbeitslosenversicherung. Bis 603 € im Monat gilt in jedem Fall der Minijob.',
      },
      {
        id: 'taxClass',
        label: 'Steuerklasse',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Steuerklasse I (Ledig / Getrennt)' },
          { value: '2', label: 'Steuerklasse II (Alleinerziehend)' },
          { value: '3', label: 'Steuerklasse III (Verheiratet, Höherverdiener)' },
          { value: '4', label: 'Steuerklasse IV (Verheiratet, Gleichverdiener)' },
          { value: '5', label: 'Steuerklasse V (Verheiratet, Geringverdiener)' },
          { value: '6', label: 'Steuerklasse VI (Zweitjob / Nebenbeschäftigung)' },
        ],
      },
      {
        id: 'federalState',
        label: 'Bundesland',
        type: 'select',
        defaultValue: 'other',
        options: [
          { value: 'other', label: 'Standard (alle weiteren Bundesländer)' },
          { value: 'bayern', label: 'Bayern (8 % Kirchensteuer)' },
          { value: 'baden_wuerttemberg', label: 'Baden-Württemberg (8 % Kirchensteuer)' },
          { value: 'sachsen', label: 'Sachsen (Besonderheit Pflegeversicherung)' },
        ],
      },
      {
        id: 'churchTax',
        label: 'Kirchensteuerpflicht',
        type: 'select',
        defaultValue: 'no',
        options: [
          { value: 'no', label: 'Keine Kirchensteuer' },
          { value: 'yes', label: 'Kirchensteuerpflichtig (evangelisch / katholisch)' },
        ],
      },
      {
        id: 'children',
        label: 'Anzahl Kinder',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Keine Kinder' },
          { value: '1', label: '1 Kind' },
          { value: '2', label: '2 Kinder' },
          { value: '3', label: '3 Kinder' },
          { value: '4', label: '4 Kinder' },
          { value: '5', label: '5 oder mehr Kinder' },
        ],
        helpText: 'Wirkt auf die Pflegeversicherung: ohne Kind ab 23 Jahren Zuschlag, ab dem 2. Kind unter 25 Jahren ein Abschlag je Kind.',
      },
      {
        id: 'age',
        label: 'Alter des Arbeitnehmers',
        type: 'number',
        defaultValue: 30,
        min: 15,
        max: 80,
        unit: 'Jahre',
        helpText: 'Relevant für den Kinderlosenzuschlag zur Pflegeversicherung ab 23 Jahren.',
      },
      {
        id: 'healthInsuranceType',
        label: 'Krankenversicherung',
        type: 'select',
        defaultValue: 'statutory',
        options: [
          { value: 'statutory', label: 'Gesetzlich versichert (GKV)' },
          { value: 'private', label: 'Privat versichert (PKV)' },
        ],
      },
      {
        id: 'pkvMonthly',
        label: 'PKV-Beitrag pro Monat (Kranken- und Pflegeversicherung)',
        type: 'number',
        defaultValue: 0,
        min: 0,
        max: 3000,
        step: 10,
        unit: '€',
        helpText: 'Gesamtbeitrag laut Versicherungsschein. Der Arbeitgeber zahlt davon die Hälfte, höchstens rund 613 € (2026). Der Eigenanteil mindert Netto und Lohnsteuer.',
        dependsOn: { field: 'healthInsuranceType', value: 'private' },
      },
      {
        id: 'kvZusatzbeitrag',
        label: 'GKV-Zusatzbeitragssatz',
        type: 'number',
        defaultValue: 2.9,
        min: 0,
        max: 5,
        step: 0.1,
        unit: '%',
        helpText: 'Amtlicher durchschnittlicher Zusatzbeitragssatz 2026: 2,9 % (BMG, BAnz AT 10.11.2025 B7; 2025: 2,5 %). Ihr kassenindividueller Satz kann abweichen; er wird je zur Hälfte von AN und AG getragen.',
      },
      {
        id: 'showEmployerShare',
        label: 'Arbeitgeberanteile einzeln anzeigen',
        type: 'boolean',
        defaultValue: false,
        helpText: 'Zeigt KV, PV, RV, AV und Umlagen des Arbeitgebers sowie seine Gesamtkosten pro Monat und Jahr.',
      },
    ],
    calculate: calculateBruttoNetto,
    formula: 'Netto = Bruttogehalt - (Lohnsteuer + Solidaritätszuschlag + Kirchensteuer) - (Rentenversicherung + Krankenversicherung + Pflegeversicherung + Arbeitslosenversicherung)',
    formulaExplanation: 'Vom Bruttogehalt werden die Sozialversicherungsbeiträge des Arbeitnehmers bis zur Beitragsbemessungsgrenze abgezogen: KV 7,3 % plus halber Zusatzbeitrag, PV 1,8 % (Sachsen 2,3 %) plus 0,6 % Kinderlosenzuschlag oder minus 0,25 Punkte je Kind ab dem zweiten, RV 9,3 %, AV 1,3 %. Die Lohnsteuer folgt dem Tarif nach § 32a EStG nach Abzug der Vorsorgepauschale (§ 39b EStG), des Arbeitnehmer-Pauschbetrags und des Sonderausgaben-Pauschbetrags. Der Arbeitgeber zahlt dieselben Anteile für KV, RV und AV, bei der PV ohne Kinderlosenzuschlag, dazu Umlagen.',
    workedExample: {
      title: 'Beispiel: 3.800 € Monatsbrutto in Steuerklasse 1, kinderlos (2026)',
      description: `Eingaben: 3.800 € Monatsbrutto, Steuerklasse 1, keine Kinder, 30 Jahre, gesetzlich versichert mit dem durchschnittlichen Zusatzbeitrag 2026 von 2,9 %, keine Kirchensteuer.
- Sozialabgaben AN: RV ${BN_EX.main.rv}, AV ${BN_EX.main.av}, KV ${BN_EX.main.kv}, PV ${BN_EX.main.pv} (inkl. 0,6 % Kinderlosenzuschlag), zusammen ${BN_EX.main.social}.
- Vorsorgepauschale nach § 39b EStG: ${BN_EX.main.vsp} im Jahr (ab 2026 ohne Mindestvorsorgepauschale).
- Lohnsteuer: ${BN_EX.main.lst} im Monat, Solidaritätszuschlag: ${BN_EX.main.solz}.
- Netto: ${BN_EX.main.net} im Monat (2025: ${BN_EX.y2025.net}).`,
      inputs: BN_EX.main.inputs,
      resultSummary: `${BN_EX.main.net} Netto pro Monat (im Tarif 2026) bzw. ${BN_EX.y2025.net} (im Tarif 2025)`,
    },
    workedExamples: [
      {
        title: 'Beispiel 1: 3.800 € Monatsbrutto im Tarif 2026 (Steuerklasse 1, 30 Jahre, kinderlos)',
        description: `Sozialabgaben ${BN_EX.main.social} (RV ${BN_EX.main.rv}, AV ${BN_EX.main.av}, KV ${BN_EX.main.kv} bei 2,9 % Zusatzbeitrag, PV ${BN_EX.main.pv}), Vorsorgepauschale nach § 39b EStG ${BN_EX.main.vsp}, Lohnsteuer ${BN_EX.main.lst}, SolZ ${BN_EX.main.solz}. Ausgezahltes Netto: ${BN_EX.main.net}.`,
        inputs: BN_EX.main.inputs,
        resultSummary: `${BN_EX.main.net} Netto pro Monat`,
      },
      {
        title: 'Beispiel 2: Dasselbe Gehaltsszenario im Vorjahr 2025 (Steuerklasse 1, kinderlos)',
        description: `Im Abrechnungsjahr 2025 galten ein Grundfreibetrag von 12.096 €, ein durchschnittlicher Zusatzbeitrag von 2,5 % und noch die Mindestvorsorgepauschale. Bei identischen 3.800 € Brutto betrugen die Sozialabgaben ${BN_EX.y2025.social}, die monatliche Lohnsteuer ${BN_EX.y2025.lst} und das Netto ${BN_EX.y2025.net} monatlich.`,
        inputs: BN_EX.y2025.inputs,
        resultSummary: `${BN_EX.y2025.net} Netto pro Monat`,
      },
      {
        title: 'Beispiel 3: Arbeitgeberanteil und Gesamtkosten bei 3.800 € Brutto (2026)',
        description: `Mit dem Schalter „Arbeitgeberanteile einzeln anzeigen“: Der Arbeitgeber zahlt KV ${BN_EX.employer.agKv}, PV ${BN_EX.employer.agPv} (ohne Kinderlosenzuschlag), RV ${BN_EX.employer.agRv} und AV ${BN_EX.employer.agAv}, zusammen ${BN_EX.employer.agSocial}. Dazu kommen ${BN_EX.employer.umlagen} Umlagen (U1, U2, Insolvenzgeld, Berufsgenossenschaft als Richtwerte).`,
        inputs: BN_EX.employer.inputs,
        resultSummary: `${BN_EX.employer.employerTotal} Arbeitgeber-Gesamtkosten pro Monat (${BN_EX.employer.employerTotalYear} im Jahr)`,
      },
      {
        title: 'Beispiel 4: 4.000 € Brutto in Sachsen, Steuerklasse 4, drei Kinder (2026)',
        description: `In Sachsen trägt der Arbeitnehmer 2,3 % Pflegeversicherung. Für das 2. und 3. Kind sinkt der Satz um je 0,25 Punkte auf 1,8 %: PV ${BN_EX.sachsen.pv}. Weitere Abzüge: KV ${BN_EX.sachsen.kv}, RV ${BN_EX.sachsen.rv}, AV ${BN_EX.sachsen.av}, Lohnsteuer ${BN_EX.sachsen.lst}. Sozialabgaben gesamt: ${BN_EX.sachsen.social}.`,
        inputs: BN_EX.sachsen.inputs,
        resultSummary: `${BN_EX.sachsen.net} Netto pro Monat`,
      },
      {
        title: 'Beispiel 5: 15 € Stundenlohn bei 40 Wochenstunden (2026)',
        description: `15 € × 40 Stunden × 13/3 = ${BN_EX.hourly.gross} brutto im Monat. In Steuerklasse 1 ohne Kinder bleiben ${BN_EX.hourly.net} netto, das sind ${BN_EX.hourly.perHour} pro Stunde.`,
        inputs: BN_EX.hourly.inputs,
        resultSummary: `${BN_EX.hourly.net} Netto pro Monat (${BN_EX.hourly.perHour} pro Stunde)`,
      },
      {
        title: 'Beispiel 6: Werkstudent mit 1.200 € brutto (2026)',
        description: `Als Werkstudent zahlen Sie nur Rentenversicherung, im Übergangsbereich reduziert: ${BN_EX.werkstudent.rv}. Lohnsteuer fällt in Steuerklasse 1 nicht an (${BN_EX.werkstudent.lst}).`,
        inputs: BN_EX.werkstudent.inputs,
        resultSummary: `${BN_EX.werkstudent.net} Netto pro Monat`,
      },
    ],
    content: {
      intro: 'Was bleibt vom Gehalt auf dem Konto? Der Brutto-Netto-Rechner zieht Lohnsteuer, Solidaritätszuschlag, Kirchensteuer und die vier Sozialabgaben ab. Jede Abgabe steht einzeln im Ergebnis: Krankenversicherung mit Zusatzbeitrag, Pflegeversicherung mit Kinderlosenzuschlag oder Kinderabschlag, Rente und Arbeitslosenversicherung. Mit einem Schalter sehen Sie zusätzlich, was Ihr Arbeitgeber für Sie zahlt. Grundlage sind die Werte 2026 und 2025 von BMF, BMAS und BMG.',
      sections: [
        {
          title: 'Welche Sozialabgaben der Rechner einzeln ausweist',
          content: 'Der Arbeitnehmer zahlt 2026 diese Anteile vom Brutto:\n- **Krankenversicherung**: 7,3 % plus die Hälfte des Zusatzbeitrags Ihrer Kasse (Durchschnitt 2026: 2,9 %, also 1,45 %). Der Zusatzbeitrag steht als eigene Zeile im Ergebnis.\n- **Pflegeversicherung**: 1,8 %, in Sachsen 2,3 %. Ohne Kind zahlen Sie ab 23 Jahren 0,6 % Kinderlosenzuschlag. Ab dem 2. Kind unter 25 Jahren sinkt Ihr Satz um 0,25 Punkte je Kind, höchstens für vier Kinder.\n- **Rentenversicherung**: 9,3 %.\n- **Arbeitslosenversicherung**: 1,3 %.\n\nKV und PV werden höchstens bis 5.812,50 € Monatsbrutto berechnet, RV und AV bis 8.450 € (Beitragsbemessungsgrenzen 2026). Was darüber liegt, ist beitragsfrei. Bei 3.800 € Brutto, kinderlos, 30 Jahre, ergeben sich 826,50 € Sozialabgaben.',
        },
        {
          title: 'Netto aus dem Stundenlohn berechnen',
          content: 'Wählen Sie beim Abrechnungszeitraum „Stundenlohn“ und tragen Sie Ihre Wochenstunden ein. Der Rechner macht daraus das Monatsbrutto: **Stundenlohn × Wochenstunden × 13/3**. Die 13/3 (≈ 4,33) stehen für 13 Wochen pro Quartal – so rechnen auch Lohnabrechnungen. Zusätzlich sehen Sie Ihren Nettolohn pro Stunde.\n\n' + STUNDENLOHN_TABLE,
        },
        {
          title: 'Werkstudent, Midijob und Minijob',
          content: 'Wer ordentlich studiert und im Semester höchstens 20 Stunden pro Woche arbeitet, ist als Werkstudent in der Kranken-, Pflege- und Arbeitslosenversicherung versicherungsfrei (Werkstudentenprivileg, § 6 Abs. 1 Nr. 3 SGB V). Es fällt nur der Rentenversicherungsbeitrag von 9,3 % an – zwischen 603,01 € und 2.000 € sogar reduziert. Lohnsteuer wird ganz normal nach Steuerklasse berechnet; bis rund ' + WS_TAXFREE_UP_TO + ' im Monat bleibt sie in Steuerklasse 1 bei null. Bis 603 € im Monat ist der Job ein Minijob.\n\n' + WERKSTUDENT_TABLE + '\n\n**Übergangsbereich (Midijob):** ' + 'Liegt das Monatsbrutto zwischen 603,01 € und 2.000 €, zahlen Sie im Übergangsbereich (Midijob) reduzierte Sozialabgaben: Die Beiträge werden auf eine geringere Bemessungsgrundlage berechnet (§ 20 Abs. 2a SGB IV). Der Rechner berücksichtigt das automatisch, die Rentenansprüche bleiben trotzdem voll erhalten. Details zeigt der [Midijob-Rechner](/rechner/midijob-rechner/).',
        },
        {
          title: 'Arbeitgeberkosten, Kirchensteuer und was Sie mit dem Ergebnis tun',
          content: 'Aktivieren Sie „Arbeitgeberanteile einzeln anzeigen“. Der Arbeitgeber zahlt bei KV, RV und AV denselben Anteil wie Sie. Bei der Pflegeversicherung zahlt er 1,8 % (Sachsen 1,3 %), den Kinderlosenzuschlag tragen Sie allein. Hinzu kommen Umlagen für Lohnfortzahlung (U1), Mutterschutz (U2), Insolvenzgeld und die Berufsgenossenschaft. Diese setzt der Rechner mit Richtwerten an; Ihre Krankenkasse und BG können abweichen. U1, U2 und Insolvenzgeldumlage fallen wie der Rentenbeitrag nur bis 8.450 € Monatsbrutto an (§ 7 Abs. 2 AAG, § 358 Abs. 2 SGB III), im Übergangsbereich auf die reduzierte Bemessungsgrundlage.\n\nBei 3.800 € Brutto kostet die Stelle den Arbeitgeber rund 4.713,90 € im Monat. Wenn Sie nur die Lohnnebenkosten eines Arbeitgebers brauchen, nutzen Sie den [Arbeitgeberkosten-Rechner](/rechner/arbeitgeberkosten-rechner/).' + '\n\n' + 'Die Kirchensteuer beträgt 8 % der Lohnsteuer in Bayern und Baden-Württemberg, sonst 9 %. Gezahlte Kirchensteuer ist als Sonderausgabe absetzbar. Der Rechner zeigt dafür die ungefähre Steuerersparnis pro Jahr, die über die Steuererklärung zurückkommt.\n\nSo nutzen Sie das Ergebnis:\n- Tragen Sie den Zusatzbeitrag Ihrer eigenen Krankenkasse ein und vergleichen Sie das Netto mit Ihrer Lohnabrechnung.\n- Für Gehaltsverhandlungen rechnen Sie mit dem [Netto-Brutto-Rechner](/rechner/netto-brutto-rechner/) vom Wunsch-Netto zurück.\n- Ihre Jahressteuer inklusive Soli prüfen Sie im [Einkommensteuerrechner](/rechner/einkommensteuerrechner/).\n- Verdienen Sie bis 2.000 € im Monat, gilt der Übergangsbereich: dafür ist der [Midijob-Rechner](/rechner/midijob-rechner/) genauer.',
        },
      ],
      details: 'In Deutschland setzt sich die Gehaltsdifferenz aus zwei großen Blöcken zusammen: Den Steuern (Lohnsteuer, ggf. Solidaritätszuschlag und Kirchensteuer) und den Sozialabgaben (Kranken-, Pflege-, Renten- und Arbeitslosenversicherung). Die Lohnsteuer wird nach den amtlichen BMF-Programmablaufplänen für den Lohnsteuerabzug 2026 bzw. 2025 ermittelt. Dabei wird die gesetzliche Vorsorgepauschale nach § 39b Abs. 2 Satz 5 Nr. 3 EStG angesetzt (Teilbeträge für Renten-, Kranken- und Pflegeversicherung, ab 2026 zusätzlich für die Arbeitslosenversicherung; die Mindestvorsorgepauschale gilt nur noch im Abrechnungsjahr 2025). Besondere Einzelfälle wie Beamtenbeihilfe, freiwillige GKV-Mitgliedschaft über der Versicherungspflichtgrenze mit Firmenzahler-Zuschuss oder pauschal besteuerte Sachbezüge werden in dieser Standardberechnung für Angestellte nicht abgebildet.',
    },
    faqs: [
      { question: 'Wie hoch sind die Sozialabgaben 2026 für Arbeitnehmer?', answer: 'Kinderlos ab 23 Jahren und mit dem durchschnittlichen Zusatzbeitrag von 2,9 % zahlen Sie 21,75 % Ihres Bruttos: RV 9,3 %, KV 8,75 %, PV 2,4 % und AV 1,3 %. Bei 3.800 € Brutto sind das 826,50 € im Monat. Über den Beitragsbemessungsgrenzen (KV/PV 5.812,50 €, RV/AV 8.450 € im Monat) steigen die Beiträge nicht weiter.' },
      { question: 'Wie viel netto bleibt bei 15 € Stundenlohn?', answer: `Bei 15 € brutto pro Stunde und 40 Wochenstunden sind das ${BN_HOUR[15].gross} brutto im Monat (Stundenlohn × Wochenstunden × 4,33). In Steuerklasse 1 ohne Kinder (2026) bleiben ${BN_HOUR[15].net} netto, rund ${BN_HOUR[15].perHour} pro Stunde. Bei 18 € sind es ${BN_HOUR[18].net}, bei 20 € ${BN_HOUR[20].net} netto im Monat.` },
      { question: 'Welche Abzüge hat ein Werkstudent?', answer: `Nur Rentenversicherung und gegebenenfalls Lohnsteuer. Kranken-, Pflege- und Arbeitslosenversicherung entfallen (Werkstudentenprivileg). In Steuerklasse 1 fällt 2026 bis etwa ${WS_TAXFREE_UP_TO} Monatsbrutto keine Lohnsteuer an. Bei ${BN_WS[1200].gross} brutto bleiben rund ${BN_WS[1200].net} netto, bei ${BN_WS[2000].gross} sind es ${BN_WS[2000].net}.` },
      { question: 'Welche Steuerklasse gilt für mich?', answer: 'Steuerklasse 1 gilt für Ledige, Geschiedene und dauernd Getrenntlebende. Steuerklasse 2 für Alleinerziehende (inkl. Entlastungsbetrag von 4.260 € nach § 24b EStG). Verheiratete wählen zwischen 4/4 (Standard bei ähnlichem Einkommen) oder 3/5 (höheres Netto beim Besserverdiener in Steuerklasse 3). Steuerklasse 6 gilt für einen Zweitjob.' },
      { question: 'Warum zahle ich bei 1.500 € brutto weniger Sozialabgaben als erwartet?', answer: 'Weil Sie im Übergangsbereich zwischen 603,01 € und 2.000 € liegen. Dort werden Ihre Beiträge auf eine reduzierte Bemessungsgrundlage berechnet. Je näher das Gehalt an 603 € liegt, desto größer die Entlastung; ab 2.000 € gelten die vollen Sätze.' },
    ],
    relatedSlugs: ['netto-brutto-rechner',
      'einkommensteuerrechner',
      'arbeitgeberkosten-rechner',
      'midijob-rechner',
      'stundenlohnrechner',
      'teilzeit-gehaltsrechner',
      'renten-brutto-netto-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'Bundesfinanzministerium (BMF) Programmablaufplan Lohnsteuer 2026 & 2025 / BMAS / BMG (durchschnittlicher Zusatzbeitragssatz 2026: 2,9 %, BAnz AT 10.11.2025 B7)',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__32a.html',
      lastVerified: '2026-10-25',
    },
  },

  // 2. NETTO-BRUTTO-RECHNER
  {
    id: 'netto-brutto-rechner',
    slug: 'netto-brutto-rechner',
    name: 'Netto-Brutto-Rechner (Wunsch-Netto in Brutto umrechnen)',
    shortName: 'Netto-Brutto-Rechner',
    category: 'steuern-gehalt',
    subcategory: 'Gehalt & Lohn',
    metaTitle: 'Netto-Brutto-Rechner 2027 – Brutto für Wunsch-Netto',
    metaDescription: 'Ermitteln Sie präzise das erforderliche Bruttogehalt für Ihr Ziel-Nettoeinkommen. Perfekt für Gehaltsverhandlungen und Arbeitsverträge.',
    h1: 'Netto-Brutto-Rechner – Erforderliches Bruttogehalt berechnen',
    shortDescription: 'Berechnet durch mathematische Näherung, wie viel Brutto Sie verdienen müssen, um ein gewünschtes Nettogehalt ausgezahlt zu bekommen.',
    searchKeywords: [
      'netto brutto rechner',
      'wie viel brutto brauche ich für 3000 netto',
      'brutto aus netto berechnen',
      'netto zu brutto',
    ],
    inputs: [
      {
        id: 'desiredNet',
        label: 'Gewünschtes Nettogehalt',
        type: 'number',
        defaultValue: 2500,
        min: 100,
        step: 50,
        unit: '€',
      },
      {
        id: 'period',
        label: 'Zeitraum',
        type: 'select',
        defaultValue: 'month',
        options: [
          { value: 'month', label: 'Monatlich' },
          { value: 'year', label: 'Jährlich' },
        ],
      },
      {
        id: 'taxClass',
        label: 'Steuerklasse',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Steuerklasse I' },
          { value: '2', label: 'Steuerklasse II (Alleinerziehend)' },
          { value: '3', label: 'Steuerklasse III' },
          { value: '4', label: 'Steuerklasse IV' },
          { value: '5', label: 'Steuerklasse V' },
          { value: '6', label: 'Steuerklasse VI' },
        ],
      },
      {
        id: 'taxYear',
        label: 'Abrechnungsjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025' },
        ],
      },
    ],
    calculate: calculateNettoBrutto,
    formula: 'Brutto = Inversion(BruttoNetto(Nettoziel, Steuerklasse, Jahr))',
    formulaExplanation: 'Da der deutsche Steuertarif progressiv verläuft und nicht linear umkehrbar ist, ermittelt ein numerisches Bisektionsverfahren das voraussichtlich benötigte Bruttogehalt rechnerisch.',
    workedExample: {
      title: 'Beispiel: 2.500 € Wunsch-Netto in Steuerklasse 1 (2026)',
      description: `Um 2.500 € netto ausgezahlt zu bekommen, ist bei Steuerklasse 1 (kinderlos, durchschnittlicher Zusatzbeitrag 2026 von 2,9 %) ein monatliches Bruttogehalt von rund ${NB_EX.primary.formattedValue} erforderlich.`,
      inputs: { desiredNet: 2500, taxClass: '1', taxYear: '2026' },
      resultSummary: `ca. ${NB_EX.primary.formattedValue} Brutto monatlich erforderlich`,
    },
    content: {
      intro: 'Bei Gehaltsverhandlungen wird fast immer über das Bruttogehalt gesprochen – für Ihren Lebensstandard zählt jedoch das Geld auf dem Konto. Dieser Rechner ermittelt sofort das nötige Brutto.',
      details: 'Durch die Steuerprogression müssen Sie für jeden zusätzlichen Netto-Euro bei höherem Gehalt überproportional mehr Brutto aushandeln. Unser Rechner hilft Ihnen, gut vorbereitet in die Gehaltsverhandlung zu gehen.',
    },
    faqs: [
      { question: 'Warum kann man Netto nicht einfach mit einer festen Prozentzahl in Brutto umrechnen?', answer: 'Weil Deutschland keinen pauschalen Steuersatz hat, sondern einen linear-progressiven Einkommensteuertarif. Je höher das Einkommen, desto höher steigt der Grenzsteuersatz an.' },
      { question: 'Wie verhält sich das Verhältnis bei Steuerklasse 3?', answer: 'In Steuerklasse 3 wird das Splittingverfahren angewendet. Dadurch fällt die Lohnsteuer deutlich geringer aus und Sie benötigen für dasselbe Wunsch-Netto spürbar weniger Brutto als in Steuerklasse 1 oder 5.' },
    ],
    relatedSlugs: ['brutto-netto-rechner', 'gehaltserhoehung-rechner', 'stundenlohnrechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'BMF Programmablaufplan / EStG; BMG: durchschnittlicher Zusatzbeitragssatz 2026 2,9 % (BAnz AT 10.11.2025 B7)',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__32a.html',
      lastVerified: '2026-10-25',
    },
  },

  // 3. EINKOMMENSTEUERRECHNER
  {
    id: 'einkommensteuerrechner',
    slug: 'einkommensteuerrechner',
    name: 'Einkommensteuerrechner (§ 32a EStG Deutschland)',
    shortName: 'Einkommensteuerrechner',
    category: 'steuern-gehalt',
    subcategory: 'Einkommensteuer & Tarif',
    metaTitle: 'Einkommensteuerrechner 2027 mit Soli & Kirchensteuer',
    metaDescription: 'Einkommensteuer 2027, 2026 und 2025 kostenlos berechnen: Steuer nach § 32a EStG, Grenzsteuersatz, Soli mit Freigrenze und Milderungszone, Kirchensteuer.',
    h1: 'Einkommensteuerrechner 2027: Steuer, Solidaritätszuschlag (Soli) und Kirchensteuer berechnen',
    shortDescription: 'Berechnet die tarifliche Einkommensteuer mit Durchschnitts- und Grenzsteuersatz für Grund- und Splittingtarif. Zeigt, ob Soli anfällt (Freigrenze, Milderungszone), und berechnet den Soli auf Wunsch direkt aus Ihrer festgesetzten Steuer.',
    searchKeywords: [
      'einkommensteuerrechner',
      'steuerrechner 2026',
      'paragraph 32a estg rechner',
      'tarifliche einkommensteuer berechnen',
      'grundfreibetrag 2026 einkommensteuer',
      'soli rechner',
      'solidaritätszuschlag rechner',
      'solz freigrenze 2026',
      'muss ich noch soli zahlen',
      'soli milderungszone berechnen',
      'kirchensteuer berechnen',
    ],
    inputs: [
      {
        id: 'mode',
        label: 'Was möchten Sie berechnen?',
        type: 'select',
        defaultValue: 'zve',
        options: [
          { value: 'zve', label: 'Einkommensteuer aus dem zu versteuernden Einkommen' },
          { value: 'soli', label: 'Soli aus bekannter Einkommensteuer (z. B. Steuerbescheid)' },
        ],
      },
      {
        id: 'taxableIncome',
        label: 'Zu versteuerndes Einkommen (zvE)',
        type: 'number',
        defaultValue: 45000,
        min: 0,
        step: 500,
        unit: '€/Jahr',
        helpText: 'Das zvE entspricht Ihren Bruttoeinkünften abzüglich Werbungskosten, Sonderausgaben und Freibeträgen.',
        dependsOn: { field: 'mode', value: 'zve' },
      },
      {
        id: 'incomeTax',
        label: 'Festgesetzte Einkommensteuer',
        type: 'number',
        defaultValue: 25000,
        min: 0,
        step: 100,
        unit: '€/Jahr',
        helpText: 'Steht im Steuerbescheid als „festgesetzte Einkommensteuer“. Für Arbeitnehmer ohne Steuererklärung: Jahreslohnsteuer laut Lohnsteuerbescheinigung.',
        dependsOn: { field: 'mode', value: 'soli' },
      },
      {
        id: 'taxYear',
        label: 'Veranlagungsjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027 (Grundfreibetrag: 12.348 € nach geltendem Recht)' },
          { value: '2026', label: '2026 (Grundfreibetrag: 12.348 €)' },
          { value: '2025', label: '2025 (Grundfreibetrag: 12.096 €)' },
        ],
      },
      {
        id: 'tariffType',
        label: 'Veranlagungsart',
        type: 'select',
        defaultValue: 'single',
        options: [
          { value: 'single', label: 'Grundtarif (Einzelveranlagung / Ledig)' },
          { value: 'splitting', label: 'Splittingtarif (Zusammenveranlagung Ehepaare)' },
        ],
        helpText: 'Bei Zusammenveranlagung verdoppelt sich auch die Soli-Freigrenze.',
      },
      {
        id: 'churchTaxRate',
        label: 'Kirchensteuer',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Keine Kirchensteuer' },
          { value: '8', label: '8 % (Bayern & Baden-Württemberg)' },
          { value: '9', label: '9 % (übrige Bundesländer)' },
        ],
      },
    ],
    calculate: calculateEinkommensteuer,
    formula: 'Zone 1: 0 € | Zone 2: (a · y + 1400) · y | Zone 3: (b · z + 2397) · z + c | Zone 4: 0,42 · zvE - d | Zone 5: 0,45 · zvE - e | Soli = 0 bis Freigrenze, sonst min(5,5 % · ESt; 11,9 % · (ESt − Freigrenze))',
    formulaExplanation: 'Offizielle Formel gemäß § 32a Abs. 1 EStG. Das zu versteuernde Einkommen wird auf volle Euro abgerundet und in 5 Tarifzonen mit degressiver Steigung der Grenzbelastung berechnet. Auf die Einkommensteuer folgt der Solidaritätszuschlag nach §§ 3, 4 SolzG: 0 € bis zur Freigrenze, danach höchstens 11,9 % des Betrags über der Freigrenze, maximal 5,5 % der Steuer. Die Kirchensteuer beträgt 8 % oder 9 % der Einkommensteuer.',
    workedExample: {
      title: 'Beispiel: 45.000 € zvE im Grundtarif (2026)',
      description: 'Grundfreibetrag: 12.348 €. Liegt in Zone 3 (Progressionszone 2): z = (45.000 − 17.799) ÷ 10.000 = 2,7201; (173,10 × z + 2.397) × z + 1.034,87 = 8.835,70 € → tarifliche Einkommensteuer 8.835 €. Durchschnittssteuersatz: 19,63 %. Grenzsteuersatz: 33,39 %. SolZ: 0 € (unter der Freigrenze von 20.350 €).',
      inputs: { taxableIncome: 45000, taxYear: '2026', tariffType: 'single' },
      resultSummary: 'ca. 8.835,00 € Einkommensteuer (19,63 % Durchschnitt)',
    },
    workedExamples: [
      {
        title: 'Beispiel 1: 45.000 € zvE im Grundtarif (2026) – kein Soli',
        description: 'Tarifliche Einkommensteuer 8.835 €, Durchschnittssteuersatz 19,63 %, Grenzsteuersatz 33,39 %. Die Steuer liegt unter der Soli-Freigrenze von 20.350 €, daher 0 € Solidaritätszuschlag.',
        inputs: { mode: 'zve', taxableIncome: 45000, taxYear: '2026', tariffType: 'single', churchTaxRate: '0' },
        resultSummary: '8.835,00 € Einkommensteuer, 0,00 € Soli',
      },
      {
        title: 'Beispiel 2: 90.000 € zvE im Grundtarif mit 9 % Kirchensteuer (2026)',
        description: 'Zone 4: 0,42 × 90.000 − 11.135,63 = 26.664 € Einkommensteuer. Sie liegt 6.314 € über der Soli-Freigrenze. Milderungszone: 11,9 % × 6.314 € = 751,37 € statt 5,5 % = 1.466,52 €. Kirchensteuer: 9 % × 26.664 € = 2.399,76 €.',
        inputs: { mode: 'zve', taxableIncome: 90000, taxYear: '2026', tariffType: 'single', churchTaxRate: '9' },
        resultSummary: '29.815,13 € Gesamtsteuer (26.664 € ESt + 751,37 € Soli + 2.399,76 € KiSt)',
      },
      {
        title: 'Beispiel 3: Soli-Modus – 25.000 € festgesetzte Einkommensteuer (ledig, 2026)',
        description: 'Überhang über die Freigrenze: 25.000 € − 20.350 € = 4.650 €. 11,9 % davon sind 553,35 €. Der volle Soli von 5,5 % läge bei 1.375,00 €. Die Milderungszone spart also 821,65 €. Voller Soli gilt erst ab rund 37.838 € Einkommensteuer.',
        inputs: { mode: 'soli', incomeTax: 25000, taxYear: '2026', tariffType: 'single', churchTaxRate: '0' },
        resultSummary: '553,35 € Solidaritätszuschlag (Milderungszone)',
      },
      {
        title: 'Beispiel 4: Soli-Modus – 41.700 € Einkommensteuer bei Zusammenveranlagung (2026)',
        description: 'Für Ehepaare gilt die doppelte Freigrenze von 40.700 €. Überhang 1.000 € × 11,9 % = 119,00 € Soli.',
        inputs: { mode: 'soli', incomeTax: 41700, taxYear: '2026', tariffType: 'splitting', churchTaxRate: '0' },
        resultSummary: '119,00 € Solidaritätszuschlag',
      },
    ],
    content: {
      intro: 'Wie viel Einkommensteuer zahlen Sie auf Ihr Jahreseinkommen, und fällt noch Solidaritätszuschlag an? Der Rechner wendet den Tarif nach § 32a EStG für 2026 und 2025 an, im Grundtarif oder Splittingtarif. Im Ergebnis stehen Durchschnitts- und Grenzsteuersatz, der Soli mit Freigrenze und Milderungszone sowie die Kirchensteuer. Kennen Sie Ihre Steuer schon aus dem Bescheid, berechnen Sie im Soli-Modus nur den Zuschlag.',
      sections: [
        {
          title: 'Zwei Modi: Steuer aus dem Einkommen oder Soli aus dem Bescheid',
          content: '- **Einkommensteuer aus dem zvE**: Sie geben das zu versteuernde Einkommen ein. Der Rechner ermittelt die tarifliche Steuer, Soli und Kirchensteuer.\n- **Soli aus bekannter Einkommensteuer**: Sie geben die festgesetzte Einkommensteuer ein, zum Beispiel aus dem Steuerbescheid. Der Rechner zeigt, ob Sie unter der Freigrenze, in der Milderungszone oder beim vollen Soli liegen.\n\nDas zvE ist nicht Ihr Bruttogehalt. Davon gehen Werbungskosten (mindestens 1.230 €), Vorsorgeaufwendungen und Sonderausgaben ab. Für das Monatsnetto aus dem Gehalt nutzen Sie den [Brutto-Netto-Rechner](/rechner/brutto-netto-rechner/).',
        },
        {
          title: 'Solidaritätszuschlag: Freigrenze und Milderungszone',
          content: 'Bis zu einer Einkommensteuer von 20.350 € (ledig) bzw. 40.700 € (zusammenveranlagt) zahlen Sie 2026 keinen Soli. Darüber beginnt die Milderungszone: Der Soli beträgt höchstens 11,9 % des Betrags über der Freigrenze. Erst ab rund 37.838 € Einkommensteuer (ledig) bzw. 75.677 € (zusammenveranlagt) gilt der volle Satz von 5,5 %.\n\nBeispiel: Bei 25.000 € Einkommensteuer zahlen Sie 553,35 € Soli statt 1.375 €. Auf Kapitalerträge mit Abgeltungsteuer fällt der Soli dagegen weiter mit 5,5 % an, die Freigrenze gilt dort nicht.',
        },
        {
          title: 'Kirchensteuer und nächste Schritte',
          content: 'Die Kirchensteuer beträgt 8 % der Einkommensteuer in Bayern und Baden-Württemberg, sonst 9 %. Sie ist als Sonderausgabe abziehbar (§ 10 Abs. 1 Nr. 4 EStG) und mindert die Steuer des Jahres, in dem Sie sie zahlen; die Erstattung erhalten Sie mit dem Steuerbescheid.\n\nWas Sie mit dem Ergebnis tun können:\n- Prüfen Sie im [Grenzsteuersatz-Rechner](/rechner/grenzsteuersatz-rechner/), wie viel von einer Gehaltserhöhung übrig bleibt.\n- Für Zinsen und Dividenden rechnen Sie mit dem [Kapitalertragsteuer-Rechner](/rechner/kapitalertragsteuer-rechner/).\n- Bei einer Abfindung lohnt der [Abfindungsrechner](/rechner/abfindungsrechner/) mit Fünftelregelung.',
        },
      ],
      details: 'Das deutsche Steuersystem schützt das Existenzminimum durch den Grundfreibetrag (12.348 € im Jahr 2026). Jeder Euro oberhalb dieses Betrags wird mit einem ansteigenden Steuersatz (ab 14 %) besteuert, bis bei 69.879 € der Spitzensteuersatz von 42 % greift. Ab 277.826 € gilt die Reichensteuer von 45 %.',
    },
    faqs: [
      { question: 'Muss ich 2026 noch Solidaritätszuschlag zahlen?', answer: 'Nur wenn Ihre Einkommensteuer über der Freigrenze liegt: 20.350 € für Ledige und 40.700 € bei Zusammenveranlagung. Das entspricht für Ledige einem zu versteuernden Einkommen von knapp 75.000 €. Die meisten Arbeitnehmer zahlen daher keinen Soli mehr.' },
      { question: 'Wie funktioniert die Milderungszone beim Soli?', answer: 'Liegt die Steuer knapp über der Freigrenze, wird der Soli nicht sofort mit 5,5 % fällig. Er beträgt höchstens 11,9 % des Betrags über der Freigrenze. Bei 25.000 € Einkommensteuer sind das 553,35 € statt 1.375 €. Ab rund 37.838 € Steuer (ledig) gilt der volle Satz.' },
      { question: 'Was ist der Unterschied zwischen Bruttoeinkommen und zu versteuerndem Einkommen (zvE)?', answer: 'Das Bruttoeinkommen ist Ihre Gesamteinnahme. Das zvE ist die tatsächliche Bemessungsgrundlage für das Finanzamt nach Abzug von Werbungskosten (mind. 1.230 € Pauschale), Vorsorgeaufwendungen (Kranken-/Rentenversicherung) und Sonderausgaben.' },
      { question: 'Was bringt das Ehegattensplitting?', answer: 'Beim Splittingverfahren (§ 32a Abs. 5 EStG) wird das gemeinsame Einkommen beider Partner halbiert, die Steuer für die Hälfte berechnet und anschließend verdoppelt. Das bringt den größten Steuervorteil, wenn ein Partner deutlich mehr verdient als der andere.' },
      { question: 'Gilt der Spitzensteuersatz von 42 % für mein gesamtes Einkommen?', answer: 'Nein, das ist ein weit verbreiteter Irrtum. Der Spitzensteuersatz ist ein Grenzsteuersatz. Er fällt nur für den Betrag an, der die Tarifgrenze (69.879 € im Jahr 2026) übersteigt. Alle Einkommensbestandteile darunter werden mit den niedrigeren Zonensätzen besteuert.' },
    ],
    relatedSlugs: ['ehegattensplitting-rechner', 'grenzsteuersatz-rechner', 'brutto-netto-rechner', 'kapitalertragsteuer-rechner', 'abfindungsrechner', 'gewerbesteuer-rechner', 'netto-brutto-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: '§ 32a EStG / Bundesgesetzblatt; §§ 3, 4 SolzG (Freigrenze 2026: 20.350 € / 40.700 €, Steuerfortentwicklungsgesetz, BGBl. 2024 I Nr. 449)',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__32a.html',
      lastVerified: '2026-10-25',
    },
  },

  // 4. GRENZSTEUERSATZ-RECHNER
  {
    id: 'grenzsteuersatz-rechner',
    slug: 'grenzsteuersatz-rechner',
    name: 'Grenzsteuersatz & Durchschnittssteuersatz Rechner',
    shortName: 'Grenzsteuersatz',
    category: 'steuern-gehalt',
    subcategory: 'Einkommensteuer & Tarif',
    metaTitle: 'Grenzsteuersatz Rechner 2027 – Steuerprogression verstehen',
    metaDescription: 'Wie viel Cent Steuer kostet der nächste verdiente Euro? Grenzsteuersatz und Durchschnittssteuersatz nach § 32a EStG berechnen.',
    h1: 'Grenzsteuersatz-Rechner – Steuerprogression & Mehrbelastung',
    shortDescription: 'Zeigt anschaulich, in welcher Progressionszone Ihr Einkommen liegt und wie hoch die Steuerbelastung auf eine Gehaltserhöhung oder zusätzliche Einnahmen ausfällt.',
    searchKeywords: [
      'grenzsteuersatz rechner',
      'durchschnittssteuersatz rechner',
      'steuerprogression rechner',
      'wie viel steuer auf gehaltserhöhung',
    ],
    inputs: [
      {
        id: 'taxableIncome',
        label: 'Zu versteuerndes Einkommen (zvE)',
        type: 'number',
        defaultValue: 50000,
        min: 0,
        step: 1000,
        unit: '€/Jahr',
      },
      {
        id: 'taxYear',
        label: 'Steuerjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025' },
        ],
      },
      {
        id: 'tariffType',
        label: 'Veranlagung',
        type: 'select',
        defaultValue: 'single',
        options: [
          { value: 'single', label: 'Grundtarif (Einzelveranlagung)' },
          { value: 'splitting', label: 'Splittingtarif (Ehepaare)' },
        ],
      },
    ],
    calculate: calculateGrenzsteuersatz,
    formula: 'Grenzsteuersatz = d(Steuer) / d(Einkommen) | Durchschnittssteuersatz = Steuer / Einkommen',
    formulaExplanation: 'Der Grenzsteuersatz ist die mathematische Ableitung der Steuerfunktion nach § 32a EStG an der Stelle des aktuellen zvE.',
    workedExample: {
      title: 'Beispiel: 50.000 € zvE im Grundtarif (2026)',
      description: `Grenzsteuersatz: ${GS_EX.primary.formattedValue}. Durchschnittssteuersatz: ${findSec(GS_EX, 'avgRate')?.formattedValue}. Auf zusätzliche 1.000 € zu versteuerndes Einkommen fallen ${findSec(GS_EX, 'taxOn1000')?.formattedValue} Einkommensteuer an.`,
      inputs: { taxableIncome: 50000, taxYear: '2026' },
      resultSummary: `${GS_EX.primary.formattedValue} Grenzsteuersatz | ${findSec(GS_EX, 'avgRate')?.formattedValue} Durchschnittssatz`,
    },
    content: {
      intro: 'Lohnt sich eine Gehaltserhöhung oder Mehrarbeit steuerlich? Mit dem Grenzsteuersatz-Rechner sehen Sie sofort, welcher Prozentsatz vom nächsten verdienten Euro an das Finanzamt fließt.',
      details: 'Weil Deutschland einen Stufentarif mit kontinuierlicher Progression nutzt, steigt der Grenzsteuersatz von 14 % (Eingangssteuersatz) stetig bis 42 % (Spitzensteuersatz) an. Der Durchschnittssteuersatz bleibt durch den steuerfreien Grundfreibetrag stets spürbar niedriger.',
    },
    faqs: [
      { question: 'Was bedeutet kalte Progression?', answer: 'Kalte Progression beschreibt den Effekt, wenn eine Gehaltserhöhung lediglich die Inflation ausgleicht, der Arbeitnehmer durch den progressiven Steuertarif aber prozentual höher besteuert wird und die reale Kaufkraft sinkt. Der Gesetzgeber passt die Tarifgrenzen daher regelmäßig an.' },
      { question: 'Kann eine Gehaltserhöhung dazu führen, dass man netto weniger hat als vorher?', answer: `Bei der Einkommensteuer nicht: Der Grenzsteuersatz erreicht höchstens 45 %, zuzüglich Soli und gegebenenfalls Kirchensteuer. Als Arbeitnehmer zahlen Sie auf die Erhöhung aber auch Sozialabgaben, deshalb bleibt weniger als die Steuer allein vermuten lässt. In Steuerklasse 1 (kinderlos, ohne Kirchensteuer) bleiben 2026 von 100 € mehr Monatsbrutto bei ${formatCurrency(GS_RAISE[0].g)} Brutto ${formatCurrency(GS_RAISE[0].keep)}, bei ${formatCurrency(GS_RAISE[1].g)} ${formatCurrency(GS_RAISE[1].keep)} und bei ${formatCurrency(GS_RAISE[2].g)} ${formatCurrency(GS_RAISE[2].keep)}. Weniger Netto als vorher ist nur durch Effekte außerhalb der Lohnabrechnung möglich, etwa wenn einkommensabhängige Leistungen wie Wohngeld wegfallen.` },
    ],
    relatedSlugs: ['einkommensteuerrechner', 'brutto-netto-rechner', 'gehaltserhoehung-rechner', 'gewerbesteuer-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: '§ 32a EStG Formelkurve',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__32a.html',
      lastVerified: '2026-01-15',
    },
  },

  // 5. SOLIDARITÄTSZUSCHLAG-RECHNER
  {
    id: 'solidaritaetszuschlag-rechner',
    slug: 'solidaritaetszuschlag-rechner',
    name: 'Solidaritätszuschlag-Rechner (SolZ Freigrenze & Milderung)',
    shortName: 'Solidaritätszuschlag',
    category: 'steuern-gehalt',
    subcategory: 'Einkommensteuer & Tarif',
    metaTitle: 'Solidaritätszuschlag Rechner 2027 – Freigrenze prüfen',
    metaDescription: 'Prüfen Sie, ob Sie 2027, 2026 oder 2025 noch Solidaritätszuschlag zahlen müssen. Berechnung mit amtlicher Freigrenze und Milderungszone.',
    h1: 'Solidaritätszuschlag-Rechner – Freigrenzen nach SolzG prüfen',
    shortDescription: 'Berechnet den Solidaritätszuschlag nach den gesetzlichen Freigrenzen (§ 3 SolzG) und der Milderungszone (§ 4 SolzG).',
    searchKeywords: ['solidaritätszuschlag rechner', 'solz rechner 2026', 'solz freigrenze', 'muss ich noch solz zahlen'],
    inputs: [
      {
        id: 'incomeTax',
        label: 'Festgesetzte Einkommensteuer / Lohnsteuer',
        type: 'number',
        defaultValue: 15000,
        min: 0,
        step: 500,
        unit: '€/Jahr',
        helpText: 'Festgesetzte Einkommensteuer laut Steuerbescheid (0 € bei Einkommen innerhalb des Grundfreibetrags).',
      },
      {
        id: 'maritalStatus',
        label: 'Familienstand / Veranlagung',
        type: 'select',
        defaultValue: 'single',
        options: [
          { value: 'single', label: 'Alleinstehend (Freigrenze: 20.350 € in 2026)' },
          { value: 'married', label: 'Verheiratet / Zusammenveranlagt (Freigrenze: 40.700 € in 2026)' },
        ],
      },
      {
        id: 'taxYear',
        label: 'Steuerjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025' },
        ],
      },
    ],
    calculate: calculateSolidaritaetszuschlag,
    formula: 'SolZ = 0 € wenn ESt <= Freigrenze | SolZ = min(5,5 % · ESt, 11,9 % · (ESt - Freigrenze))',
    formulaExplanation: 'Nach dem Gesetz zur Rückführung des Solidaritätszuschlags zahlen rund 90 % der Steuerzahler keinen SolZ mehr. Bei Überschreiten der Freigrenze greift eine Milderungszone nach § 4 SolzG.',
    workedExample: {
      title: 'Beispiel: 15.000 € Einkommensteuer (Single, 2026)',
      description: 'Da die Steuer unter der Freigrenze von 20.350 € liegt, fällt genau 0,00 € Solidaritätszuschlag an.',
      inputs: { incomeTax: 15000, maritalStatus: 'single', taxYear: '2026' },
      resultSummary: '0,00 € SolZ (vollständig befreit)',
    },
    content: {
      intro: 'Der Solidaritätszuschlag wurde für die große Mehrheit der Bürger abgeschafft. Nur wer eine hohe Einkommensteuer zahlt oder Kapitaleinkünfte versteuert, ist noch abgabepflichtig.',
      details: 'Liegt Ihre Einkommensteuer knapp über der Freigrenze (20.350 € für Alleinstehende bzw. 40.700 € bei Zusammenveranlagung im Jahr 2026, § 3 Abs. 3 SolzG), greift die Milderungszone: Der SolZ steigt schrittweise mit maximal 11,9 % des übersteigenden Betrags an, bis die volle Höhe von 5,5 % erreicht ist.',
    },
    faqs: [
      { question: 'Gilt die SolZ-Freigrenze auch für Kapitalerträge?', answer: 'Nein, auf die Abgeltungsteuer (25 % Kapitalertragsteuer bei Zinsen, Dividenden und ETF-Gewinnen) wird der Solidaritätszuschlag von 5,5 % weiterhin grundsätzlich erhoben, sofern kein Freistellungsauftrag greift.' },
    ],
    relatedSlugs: ['einkommensteuerrechner', 'brutto-netto-rechner', 'kirchensteuer-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: '§ 3, § 4 Solidaritätszuschlaggesetz (SolzG); Freigrenze 2026: 20.350 € / 40.700 € (Steuerfortentwicklungsgesetz, BGBl. 2024 I Nr. 449)',
      sourceUrl: 'https://www.gesetze-im-internet.de/solzg_1995/',
      lastVerified: '2026-10-25',
    },
  },

  // 6. KIRCHENSTEUER-RECHNER
  {
    id: 'kirchensteuer-rechner',
    slug: 'kirchensteuer-rechner',
    name: 'Kirchensteuer-Rechner (Bundesland & Steuerabzug)',
    shortName: 'Kirchensteuer',
    category: 'steuern-gehalt',
    subcategory: 'Einkommensteuer & Tarif',
    metaTitle: 'Kirchensteuer Rechner 2027 – Bundesländer & Nettobelastung',
    metaDescription: 'Berechnen Sie Ihre Kirchensteuer für alle deutschen Bundesländer (8 % oder 9 %) inklusive der Ersparnis durch den Sonderausgabenabzug.',
    h1: 'Kirchensteuer-Rechner – Kirchenlohnsteuer berechnen',
    shortDescription: 'Ermittelt die Kirchensteuer anhand Ihrer Einkommensteuer oder Lohnsteuer und berücksichtigt den steuermindernden Sonderausgabenabzug.',
    searchKeywords: ['kirchensteuer rechner', 'wie viel kirchensteuer zahle ich', 'kirchensteuer bayern', 'kirchensteuer sonderausgaben'],
    inputs: [
      {
        id: 'incomeTax',
        label: 'Festgesetzte Lohnsteuer oder Einkommensteuer',
        type: 'number',
        defaultValue: 6000,
        min: 0,
        step: 200,
        unit: '€/Jahr',
      },
      {
        id: 'churchTaxRate',
        label: 'Bundesland / Steuersatz',
        type: 'select',
        defaultValue: '9',
        options: [
          { value: '9', label: '9 % (alle Bundesländer außer Bayern & Baden-Württemberg)' },
          { value: '8', label: '8 % (Bayern & Baden-Württemberg)' },
        ],
      },
      {
        id: 'marginalRate',
        label: 'Ihr persönlicher Grenzsteuersatz (Schätzung)',
        type: 'number',
        defaultValue: 30,
        min: 14,
        max: 45,
        unit: '%',
        helpText: 'Kirchensteuer ist als Sonderausgabe abzugsfähig. Ihr Grenzsteuersatz bestimmt die Rückerstattung über die Steuererklärung.',
      },
    ],
    calculate: calculateKirchensteuer,
    formula: 'Kirchensteuer = Einkommensteuer · (8 % bzw. 9 %) | Reale Belastung = Kirchensteuer - (Kirchensteuer · Grenzsteuersatz)',
    formulaExplanation: 'Die Kirchensteuer wird als Zuschlag zur Einkommensteuer bzw. Lohnsteuer erhoben. Da gezahlte Kirchensteuer nach § 10 Abs. 1 Nr. 4 EStG unbegrenzt als Sonderausgabe abziehbar ist, sinkt die tatsächliche Belastung spürbar.',
    workedExample: {
      title: 'Beispiel: 6.000 € Lohnsteuer bei 9 % Kirchensteuer',
      description: 'Brutto-Kirchensteuer: 540,00 €. Bei 30 % Grenzsteuersatz mindert der Sonderausgabenabzug die Einkommensteuer um ca. 162 €. Reale Nettobelastung: 378,00 €.',
      inputs: { incomeTax: 6000, churchTaxRate: '9', marginalRate: 30 },
      resultSummary: '540,00 € Kirchensteuer (378,00 € reale Nettobelastung)',
    },
    content: {
      intro: 'Mitglieder der evangelischen und katholischen Kirche zahlen in Deutschland Kirchensteuer. Dieser Rechner ermittelt den Abzug und zeigt die reale Auswirkung nach der Steuererklärung.',
      details: 'In Bayern und Baden-Württemberg beträgt der Kirchensteuersatz 8 %, in allen anderen 14 Bundesländern 9 %. Durch den Sonderausgabenabzug erstattet das Finanzamt über die Steuererklärung einen erheblichen Teil der Kirchensteuer zurück.',
    },
    faqs: [
      { question: 'Gibt es eine Kappung bei sehr hohem Einkommen?', answer: 'Ja, in den meisten Bundesländern gibt es auf Antrag eine Kappung der Kirchensteuer auf 2,75 % bis 3,5 % des zu versteuernden Einkommens, um Spitzenverdiener nicht übermäßig zu belasten.' },
    ],
    relatedSlugs: ['einkommensteuerrechner', 'brutto-netto-rechner', 'solidaritaetszuschlag-rechner', 'kapitalertragsteuer-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'Kirchensteuergesetze der Bundesländer / § 10 Abs. 1 Nr. 4 EStG',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__10.html',
      lastVerified: '2026-01-15',
    },
  },

  // 7. SOZIALABGABEN-RECHNER
  {
    id: 'sozialabgaben-rechner',
    slug: 'sozialabgaben-rechner',
    name: 'Sozialabgaben-Rechner (RV, KV, PV & ALV Beiträge)',
    shortName: 'Sozialabgaben',
    category: 'steuern-gehalt',
    subcategory: 'Sozialabgaben & Vorsorge',
    metaTitle: 'Sozialabgaben Rechner 2027 – Beiträge AN & AG berechnen',
    metaDescription: 'Detaillierte Aufschlüsselung aller Sozialversicherungsbeiträge für Arbeitnehmer und Arbeitgeber inklusive Beitragsbemessungsgrenzen 2027 und 2026.',
    h1: 'Sozialabgaben-Rechner – Gesetzliche Sozialversicherung 2027',
    shortDescription: 'Schlüsselt Renten-, Kranken-, Pflege- und Arbeitslosenversicherung centgenau nach Arbeitnehmer- und Arbeitgeberanteilen auf.',
    searchKeywords: ['sozialabgaben rechner', 'sozialversicherungsbeiträge 2026 berechnen', 'beitragsbemessungsgrenze 2026', 'krankenversicherung arbeitnehmer anteil'],
    inputs: [
      {
        id: 'monthlyGross',
        label: 'Monatliches Bruttogehalt',
        type: 'number',
        defaultValue: 4000,
        min: 0,
        step: 50,
        unit: '€',
      },
      {
        id: 'taxYear',
        label: 'Jahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025' },
        ],
      },
      {
        id: 'federalState',
        label: 'Bundesland',
        type: 'select',
        defaultValue: 'other',
        options: [
          { value: 'other', label: 'Alle Bundesländer außer Sachsen' },
          { value: 'sachsen', label: 'Sachsen (Pflegeversicherung AN 2,3 % / AG 1,3 %)' },
        ],
      },
      {
        id: 'children',
        label: 'Anzahl Kinder',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Keine Kinder (Kinderlosenzuschlag ab 23)' },
          { value: '1', label: '1 Kind' },
          { value: '2', label: '2 Kinder (-0,25 % PV)' },
          { value: '3', label: '3 Kinder (-0,50 % PV)' },
          { value: '4', label: '4 Kinder (-0,75 % PV)' },
          { value: '5', label: '5 oder mehr Kinder (-1,00 % PV)' },
        ],
      },
      {
        id: 'kvZusatzbeitrag',
        label: 'GKV-Zusatzbeitrag',
        type: 'number',
        defaultValue: 2.9,
        min: 0,
        max: 5,
        step: 0.1,
        unit: '%',
        helpText: 'Kassenindividueller Zusatzbeitrag (0 % bei Kassen ohne Zusatzbeitrag). Amtlicher Durchschnitt 2026: 2,9 % (BMG, BAnz AT 10.11.2025 B7).',
      },
    ],
    calculate: calculateSozialabgaben,
    formula: 'Gesamt-SV = RV (18,6 %) + AV (2,6 %) + KV (14,6 % + Zusatz) + PV (3,6 % + Kinderlos)',
    formulaExplanation: 'Beiträge werden paritätisch geteilt und bis zu den gesetzlichen Beitragsbemessungsgrenzen erhoben (2026: 8.450 € für RV/AV und 5.812,50 € für KV/PV monatlich).',
    workedExample: {
      title: 'Beispiel: 4.000 € Monatsbrutto (2026, kinderlos)',
      description: 'AN-Anteile: RV (9,3 % = 372 €), AV (1,3 % = 52 €), KV (7,3 % + ½ × 2,9 % Ø-Zusatzbeitrag = 8,75 % = 350 €), PV (2,4 % = 96 €). Gesamt-SV für den Arbeitnehmer: 870,00 € monatlich.',
      inputs: { monthlyGross: 4000, taxYear: '2026', children: '0' },
      resultSummary: '870,00 € monatliche Sozialabgaben (Arbeitnehmeranteil)',
    },
    content: {
      intro: 'Die gesetzliche Sozialversicherung in Deutschland schützt vor großen Lebensrisiken: Krankheit, Pflegebedürftigkeit, Erwerbslosigkeit und Alter. Arbeitnehmer und Arbeitgeber teilen sich diese Kosten weitgehend zur Hälfte.',
      details: 'Für Gutverdiener greift der Schutz der Beitragsbemessungsgrenzen: Wer mehr als die BBG verdient, zahlt auf den darüberliegenden Betrag keine weiteren Sozialversicherungsbeiträge.',
    },
    faqs: [
      { question: 'Was ist die Beitragsbemessungsgrenze (BBG)?', answer: 'Die BBG ist der maximale Bruttobetrag, von dem Sozialversicherungsbeiträge berechnet werden. Einkommen oberhalb dieser Grenze ist beitragsfrei.' },
    ],
    relatedSlugs: ['brutto-netto-rechner', 'arbeitgeberkosten-rechner', 'midijob-rechner', 'renten-brutto-netto-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'Sozialversicherungs-Rechengrößenverordnung 2026 (BMAS); BMG: durchschnittlicher Zusatzbeitragssatz 2026 2,9 % (BAnz AT 10.11.2025 B7)',
      sourceUrl: 'https://www.bmas.de/DE/Soziales/Sozialversicherung/Gesetzliche-Rentenversicherung/beitragsbemessungsgrenzen.html',
      lastVerified: '2026-10-25',
    },
  },

  // 8. ARBEITGEBERKOSTEN-RECHNER
  {
    id: 'arbeitgeberkosten-rechner',
    slug: 'arbeitgeberkosten-rechner',
    name: 'Arbeitgeberkosten-Rechner (Lohnnebenkosten & AG-Brutto)',
    shortName: 'Arbeitgeberkosten',
    category: 'steuern-gehalt',
    subcategory: 'Gehalt & Lohn',
    metaTitle: 'Arbeitgeberkosten Rechner 2027 – Lohnnebenkosten berechnen',
    metaDescription: 'Ermitteln Sie die echten Gesamtkosten eines Mitarbeiters für den Arbeitgeber: Brutto plus AG-Sozialabgaben, Umlagen U1, U2, U3 und Berufsgenossenschaft.',
    h1: 'Arbeitgeberkosten-Rechner – Echte Mitarbeiterkosten berechnen',
    shortDescription: 'Kalkuliert die tatsächlichen Gesamtkosten eines Angestellten inklusive aller gesetzlichen Arbeitgeberanteile und Umlagen.',
    searchKeywords: ['arbeitgeberkosten rechner', 'lohnnebenkosten rechner', 'was kostet ein mitarbeiter arbeitgeber', 'arbeitgeberbrutto berechnen'],
    inputs: [
      {
        id: 'monthlyGross',
        label: 'Mitarbeiter-Bruttogehalt',
        type: 'number',
        defaultValue: 3500,
        min: 100,
        step: 50,
        unit: '€/Monat',
      },
      {
        id: 'taxYear',
        label: 'Abrechnungsjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025' },
        ],
      },
    ],
    calculate: calculateArbeitgeberkosten,
    formula: 'Arbeitgeber-Gesamtkosten = Bruttogehalt + AG-Anteile SV + Umlage U1 + Umlage U2 + Umlage U3 + Berufsgenossenschaft',
    formulaExplanation: 'Neben dem Bruttogehalt trägt der Arbeitgeber rund 19,5 % bis 21 % gesetzliche Sozialversicherungsbeiträge sowie Umlagen für Entgeltfortzahlung (U1), Mutterschutz (U2), Insolvenzgeld (U3) und gesetzliche Unfallversicherung.',
    workedExample: {
      title: 'Beispiel: 3.500 € Monatsbrutto (2026)',
      description: 'Brutto: 3.500 €. AG-Anteil SV: 740,25 € (RV 9,3 % = 325,50 €, AV 1,3 % = 45,50 €, KV 7,3 % + ½ × 2,9 % Ø-Zusatzbeitrag = 306,25 €, PV 1,8 % = 63,00 €). Umlagen: 101,50 € (U1 ca. 1,1 %, U2 ca. 0,35 %, Insolvenzgeldumlage 0,15 %, BG ca. 1,3 %). Monatliche Gesamtkosten: 4.341,75 € (ca. 24 % Nebenkostenaufschlag).',
      inputs: { monthlyGross: 3500, taxYear: '2026' },
      resultSummary: 'ca. 4.341,75 € Arbeitgeber-Gesamtkosten pro Monat',
    },
    content: {
      intro: 'Was kostet eine Neueinstellung wirklich? Für Unternehmen und Selbstständige ist das Bruttogehalt nur ein Teil der Wahrheit. Dieser Rechner ermittelt die vollständigen Lohnnebenkosten.',
      details: 'Die Sozialversicherungsbeiträge des Arbeitgebers werden bis zu den Beitragsbemessungsgrenzen berechnet, die Umlagen U1, U2 und die Insolvenzgeldumlage bis zur Grenze der Rentenversicherung. Hinzu kommen betriebliche Kosten wie Arbeitsplatz, Softwarelizenzen und Fortbildungen. Für Minijobs und Midijobs bis 2.000 € gelten eigene Regeln, die dieser Rechner nicht abbildet: Nutzen Sie dafür den [Minijob-Rechner](/rechner/minijob-rechner/) oder den [Brutto-Netto-Rechner](/rechner/brutto-netto-rechner/) mit Arbeitgeberanteil.',
    },
    faqs: [
      { question: 'Was sind die Umlagen U1, U2 und U3?', answer: 'Die Umlage U1 finanziert die Erstattung von Arbeitgeberkosten bei Krankheit (für Betriebe bis 30 Mitarbeiter). Die Umlage U2 erstattet Mutterschutzaufwendungen. Die Umlage U3 (Insolvenzgeldumlage) sichert das Insolvenzgeld; ihr Satz beträgt 2026 gesetzlich 0,15 % (§ 360 SGB III). U1 und U2 legt jede Krankenkasse in ihrer Satzung selbst fest, der Rechner setzt dafür Durchschnittswerte an.' },
    ],
    relatedSlugs: ['brutto-netto-rechner', 'sozialabgaben-rechner', 'stundenlohnrechner', 'netto-brutto-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'BMAS / Spitzenverbände der Sozialversicherung; BMG: Ø-Zusatzbeitrag 2026 2,9 % (BAnz AT 10.11.2025 B7); Insolvenzgeldumlage 0,15 % (§ 360 SGB III)',
      sourceUrl: 'https://www.bmas.de/DE/Soziales/Sozialversicherung/Gesetzliche-Rentenversicherung/beitragsbemessungsgrenzen.html',
      lastVerified: '2026-10-25',
    },
  },

  // 9. MINIJOB-RECHNER
  {
    id: 'minijob-rechner',
    slug: 'minijob-rechner',
    name: 'Minijob-Rechner (633 € & 603 € Grenze)',
    shortName: 'Minijob-Rechner',
    category: 'steuern-gehalt',
    subcategory: 'Sonderzahlungen & Minijob',
    metaTitle: 'Minijob Rechner 2027 (633 €) – Abgaben & Netto berechnen',
    metaDescription: 'Berechnen Sie Nettoverdienst und Arbeitgeberkosten für geringfügige Beschäftigung bei der gesetzlichen Minijob-Grenze (633 € ab 2027 / 603 € in 2026).',
    h1: 'Minijob-Rechner – Geringfügige Beschäftigung berechnen',
    shortDescription: 'Ermittelt den Auszahlungsbetrag für Minijobber mit und ohne Befreiung von der Rentenversicherungspflicht sowie die Pauschalabgaben des Arbeitgebers.',
    searchKeywords: ['minijob rechner 2027', 'minijob grenze 2027', '633 euro minijob rechner', 'minijob rechner 2026', '603 euro minijob rechner', '556 euro minijob', 'minijob rentenversicherung befreiung rechner', 'minijob grenze 2026', 'minijob rechner', 'minijob abgaben arbeitgeber'],
    inputs: [
      {
        id: 'earnings',
        label: 'Monatlicher Minijob-Verdienst',
        type: 'number',
        defaultValue: getMinijobPeriod().grenze,
        min: 10,
        max: getMinijobPeriodByYear(2027)!.grenze,
        step: 10,
        unit: '€',
      },
      {
        id: 'taxYear',
        label: 'Jahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027 (Grenze: 633 €)' },
          { value: '2026', label: '2026 (Grenze: 603 €)' },
          { value: '2025', label: '2025 (Grenze: 556 €)' },
        ],
      },
      {
        id: 'rvOptOut',
        label: 'Befreiung von der Rentenversicherungspflicht',
        type: 'select',
        defaultValue: 'yes',
        options: [
          { value: 'yes', label: 'Ja, befreien lassen (Brutto = Netto, kein Eigenanteil)' },
          { value: 'no', label: 'Nein, rentenversicherungspflichtig bleiben (3,6 % Eigenanteil für Rentenpunkte)' },
        ],
      },
    ],
    calculate: calculateMinijob,
    formula: 'Netto = Verdienst - (RV-Pflicht ? Verdienst · 3,6 % : 0 €) | AG-Kosten = Verdienst · 131,17 % (2026)',
    formulaExplanation: 'Minijobber sind versicherungsfrei in KV, PV und ALV. In der Rentenversicherung gilt Versicherungspflicht mit Befreiungsoption. Der Arbeitgeber zahlt 2026 höchstens 31,17 % an die Minijob-Zentrale: 13 % KV, 15 % RV, 2 % Pauschsteuer, 0,8 % Umlage U1, 0,22 % Umlage U2 und 0,15 % Insolvenzgeldumlage (2025: U1 1,1 %, zusammen 31,47 %).',
    workedExample: {
      title: 'Beispiel: 603 € Minijob (2026) mit Befreiungsantrag',
      description: 'Auszahlung: 603,00 € (Brutto gleich Netto). Der Arbeitgeber zahlt 187,96 € Pauschalabgaben (31,17 %: RV 15 %, KV 13 %, Pauschsteuer 2 %, U1 0,8 %, U2 0,22 %, Insolvenzgeldumlage 0,15 %).',
      inputs: { earnings: 603, rvOptOut: 'yes', taxYear: '2026' },
      resultSummary: '603,00 € Nettoauszahlung (100 %)',
    },
    content: {
      intro: 'Die Minijob-Grenze ist dynamisch an den gesetzlichen Mindestlohn gekoppelt und liegt 2026 bei 603 € monatlich (13,90 € Mindestlohn × 130 ÷ 3, aufgerundet; 2025: 556 €). Dieser Rechner zeigt Vor- und Nachteile der Rentenversicherungsbefreiung.',
      details: 'Wer auf die Befreiung verzichtet und den geringen Eigenanteil von 3,6 % (bei 603 € rund 22 €/Monat) zahlt, erwirbt vollwertige Rentenansprüche, Wartezeitmonate für die Altersrente und Anspruch auf Reha-Leistungen.',
    },
    faqs: [
      { question: 'Lohnt sich die Befreiung von der Rentenversicherungspflicht im Minijob?', answer: 'Für Studierende oder Personen ohne sonstige Pflichtversicherung kann sich das Einzahlen lohnen, da mit geringem Eigenbeitrag Beitragsmonate für die Altersrente und der Anspruch auf Erwerbsminderungsrente gesichert werden.' },
      { question: 'Wie hoch ist die Minijob-Grenze 2026?', answer: 'Seit dem 1. Januar 2026 liegt die Minijob-Grenze bei 603 € im Monat (2025: 556 €). Sie ist an den Mindestlohn gekoppelt und steigt mit ihm. Im Jahr dürfen Sie damit bis zu 7.236 € verdienen. Ein gelegentliches, unvorhersehbares Überschreiten ist in bis zu zwei Kalendermonaten pro Jahr erlaubt.' },
      { question: 'Wie viele Stunden darf ich im Minijob arbeiten?', answer: 'Zum Mindestlohn von 13,90 € (2026) sind es höchstens 43,38 Stunden im Monat, im Schnitt rund 10 Stunden pro Woche. Bei höherem Stundenlohn sind es weniger. Ihre genaue Stundenzahl zeigt der [Minijob-Stundenrechner](/rechner/minijob-stunden-rechner/).' },
      { question: 'Wie hoch ist die Minijob-Grenze 2027?', answer: 'Ab dem 1. Januar 2027 steigt der Mindestlohn auf 14,60 € und die Minijob-Grenze auf 633 € im Monat (7.596 € im Jahr). Die Formel: Mindestlohn × 130 / 3, auf volle Euro aufgerundet.' },
    ],
    relatedSlugs: ['minijob-stunden-rechner', 'midijob-rechner', 'brutto-netto-rechner', 'stundenlohnrechner', 'bonus-netto-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'Minijob-Zentrale / § 8 Abs. 1a SGB IV (Minijob-Grenze 2026: 603 €; Abgaben 2026 höchstens 31,17 % inkl. U1 0,8 %, U2 0,22 %, Insolvenzgeldumlage 0,15 %)',
      sourceUrl: 'https://www.minijob-zentrale.de/DE/fuer-gewerbetreibende/abgaben-und-steuern/abgaben-und-steuern_node.html',
      lastVerified: '2026-10-25',
    },
  },

  // 10. MIDIJOB-RECHNER
  {
    id: 'midijob-rechner',
    slug: 'midijob-rechner',
    name: 'Midijob-Rechner (Übergangsbereich bis 2.000 €)',
    shortName: 'Midijob-Rechner',
    category: 'steuern-gehalt',
    subcategory: 'Sonderzahlungen & Minijob',
    metaTitle: 'Midijob Rechner 2027 – Übergangsbereich bis 2.000 €',
    metaDescription: 'Berechnen Sie Ihre ermäßigten Sozialversicherungsbeiträge und das Nettogehalt im Midijob-Übergangsbereich von 633,01 € bis 2.000 € (2027) bzw. ab 603,01 € (2026).',
    h1: 'Midijob-Rechner – Gleitzone nach § 20 SGB IV',
    shortDescription: 'Ermittelt die gesetzlich reduzierten Arbeitnehmer-Sozialabgaben im Übergangsbereich mit voller Rentenanspruchs-Garantie.',
    searchKeywords: ['midijob rechner 2026', 'übergangsbereich rechner', 'gleitzone rechner sgb iv', 'midijob abzüge berechnen'],
    inputs: [
      {
        id: 'earnings',
        label: 'Monatliches Bruttoeinkommen',
        type: 'number',
        defaultValue: 1200,
        min: 557,
        max: 2000,
        step: 50,
        unit: '€',
      },
      {
        id: 'taxYear',
        label: 'Abrechnungsjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027 (Übergangsbereich: 633,01 € bis 2.000 €)' },
          { value: '2026', label: '2026 (Übergangsbereich: 603,01 € bis 2.000 €)' },
          { value: '2025', label: '2025 (Übergangsbereich: 556,01 € bis 2.000 €)' },
        ],
      },
      {
        id: 'children',
        label: 'Kinder (für die Pflegeversicherung)',
        type: 'select',
        defaultValue: '0',
        options: [
          { value: '0', label: 'Keine Kinder' },
          { value: '1', label: '1 Kind' },
          { value: '2', label: '2 Kinder' },
          { value: '3', label: '3 Kinder' },
          { value: '4', label: '4 Kinder' },
          { value: '5', label: '5 oder mehr Kinder' },
        ],
        helpText: 'Kinderlose ab 23 Jahren zahlen 0,6 % Zuschlag zur Pflegeversicherung, ab dem 2. Kind sinkt der Beitrag. Gerechnet wird mit Steuerklasse 1, ohne Kirchensteuer.',
      },
    ],
    calculate: calculateMidijob,
    formula: 'Beitragspflichtige Einnahme AN = 2.000 / (2.000 - MinijobGrenze) · (Entgelt - MinijobGrenze)',
    formulaExplanation: 'Nach § 20 Abs. 2a SGB IV zahlen Arbeitnehmer ihren Beitragsanteil nur auf eine reduzierte beitragspflichtige Einnahme, die von 0 € an der Minijob-Grenze auf das volle Entgelt bei 2.000 € ansteigt. Der Faktor F (2026: 0,6619) bestimmt die Einnahme für den Gesamtbeitrag und damit den Arbeitgeberanteil.',
    workedExample: {
      title: 'Beispiel: 1.200 € Brutto im Midijob (2026)',
      description: `Beitragspflichtige Einnahme Arbeitnehmer: 2.000 ÷ 1.397 × (1.200 − 603) = ${findSec(MIDI_EX, 'reducedBase')?.formattedValue}. Effektiver Sozialabgabensatz für den Arbeitnehmer (kinderlos, ab 23 Jahren): ${findSec(MIDI_EX, 'effectiveRate')?.formattedValue} statt regulär gut 21 %. Voller Rentenanspruch bleibt bestehen.`,
      inputs: { earnings: 1200, taxYear: '2026', children: '0' },
      resultSummary: `${MIDI_EX.primary.formattedValue} Nettoverdienst bei reduzierten Beiträgen`,
    },
    content: {
      intro: 'Der Übergangsbereich (Midijob) verhindert, dass Arbeitnehmer beim Überschreiten der Minijob-Grenze abrupt mit den vollen 20 % Sozialabgaben belastet werden.',
      details: 'Besonderer Vorteil: Obwohl Sie als Arbeitnehmer im Midijob reduzierte Beiträge zahlen, werden für Ihre spätere Rente die vollen Bruttoarbeitsentgelte zugrunde gelegt (§ 70 Abs. 1a SGB VI).',
    },
    faqs: [
      { question: 'Bekomme ich im Midijob weniger Rente, weil ich weniger einzahle?', answer: 'Nein! Seit der Gesetzesreform führt die Beitragsreduzierung im Übergangsbereich zu keinen Nachteilen bei der Rentenberechnung. Es zählt das volle Bruttoentgelt.' },
    ],
    relatedSlugs: ['minijob-rechner', 'brutto-netto-rechner', 'sozialabgaben-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: '§ 20 Abs. 2a SGB IV; Faktor F 2026 = 0,6619 (BMAS-Bekanntmachung vom 25.11.2025, BAnz AT 18.12.2025 B5)',
      sourceUrl: 'https://www.gesetze-im-internet.de/sgb_4/__20.html',
      lastVerified: '2026-10-25',
    },
  },

  // 11. BONUS-NETTO-RECHNER
  {
    id: 'bonus-netto-rechner',
    slug: 'bonus-netto-rechner',
    name: 'Bonus-Netto-Rechner (Weihnachtsgeld & Einmalbezug)',
    shortName: 'Bonus-Netto',
    category: 'steuern-gehalt',
    subcategory: 'Sonderzahlungen & Minijob',
    metaTitle: 'Bonus-Netto-Rechner 2027 – Netto von Sonderzahlung',
    metaDescription: 'Berechnen Sie, wie viel Netto von Ihrer Einmalzahlung, Prämie oder Ihrem Weihnachtsgeld nach Steuern und Sozialabgaben übrig bleibt.',
    h1: 'Bonus-Netto-Rechner – Netto von Prämie & Weihnachtsgeld',
    shortDescription: 'Ermittelt die Abzüge auf sonstige Bezüge nach der offiziellen BMF-Jahressteuermethode.',
    searchKeywords: ['bonus netto rechner', 'weihnachtsgeld netto rechner', 'wie viel netto von prämie', 'sonstige bezüge steuer berechnen'],
    inputs: [
      {
        id: 'regularGrossYear',
        label: 'Reguläres Jahresbruttogehalt (ohne Bonus)',
        type: 'number',
        defaultValue: 48000,
        min: 1000,
        step: 1000,
        unit: '€/Jahr',
      },
      {
        id: 'bonus',
        label: 'Höhe der Einmalzahlung (Brutto-Bonus)',
        type: 'number',
        defaultValue: 4000,
        min: 100,
        step: 250,
        unit: '€',
      },
      {
        id: 'taxClass',
        label: 'Steuerklasse',
        type: 'select',
        defaultValue: '1',
        options: [
          { value: '1', label: 'Steuerklasse I' },
          { value: '2', label: 'Steuerklasse II (Alleinerziehend)' },
          { value: '3', label: 'Steuerklasse III' },
          { value: '4', label: 'Steuerklasse IV' },
          { value: '5', label: 'Steuerklasse V' },
          { value: '6', label: 'Steuerklasse VI' },
        ],
      },
      {
        id: 'churchTax',
        label: 'Kirchensteuer',
        type: 'select',
        defaultValue: 'no',
        options: [
          { value: 'no', label: 'Nein' },
          { value: 'yes', label: 'Ja (9 %)' },
        ],
      },
      {
        id: 'taxYear',
        label: 'Jahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025' },
        ],
      },
    ],
    calculate: calculateBonusNetto,
    formula: 'Netto(Bonus) = Jahresnetto(Gehalt + Bonus) − Jahresnetto(Gehalt)',
    formulaExplanation: 'Einmalzahlungen werden als sonstige Bezüge abgerechnet: Lohnsteuer, Soli und Kirchensteuer ergeben sich aus der Jahressteuer mit und ohne Bonus, Sozialabgaben fallen bis zu den Beitragsbemessungsgrenzen an. Der Rechner nutzt dafür dieselbe Berechnung wie der Brutto-Netto-Rechner (kinderlos ab 23, gesetzlich versichert mit durchschnittlichem Zusatzbeitrag).',
    workedExample: {
      title: 'Beispiel: 4.000 € Bonus bei 48.000 € regulärem Jahresgehalt',
      description: `Steuerklasse 1, kinderlos, ohne Kirchensteuer (2026): Auf den Bonus entfallen ${findSec(BONUS_EX, 'taxOnBonus')?.formattedValue} Steuern und ${findSec(BONUS_EX, 'svOnBonus')?.formattedValue} Sozialabgaben. Netto-Auszahlung: ${BONUS_EX.primary.formattedValue}.`,
      inputs: { regularGrossYear: 48000, bonus: 4000, taxClass: '1', churchTax: 'no', taxYear: '2026' },
      resultSummary: `${BONUS_EX.primary.formattedValue} Netto-Auszahlung vom 4.000 € Bonus`,
    },
    content: {
      intro: 'Freude über die Sonderzahlung, Enttäuschung auf dem Gehaltszettel: Warum werden Boni und Weihnachtsgeld gefühlt so stark besteuert? Dieser Rechner schafft Klarheit.',
      details: 'Einmalbezüge werden nach der Jahrestabelle abgerechnet. Sie fallen rechnerisch auf die obersten Euro Ihres Einkommens und unterliegen daher voll Ihrem Grenzsteuersatz.',
    },
    faqs: [
      { question: 'Werden auf den Bonus auch Sozialabgaben fällig?', answer: 'Ja, sofern Ihr reguläres Gehalt die jährliche Beitragsbemessungsgrenze noch nicht überschritten hat. Liegen Sie bereits über der BBG (101.400 € in der Rentenversicherung 2026), ist der Bonus komplett beitragsfrei.' },
      { question: 'Warum bleibt vom Weihnachtsgeld prozentual weniger Netto übrig als vom regulären Monatsgehalt?', answer: 'Weil Einmalzahlungen als sonstige Bezüge nach der BMF-Jahressteuermethode auf das bereits bezogene Jahresgehalt aufgeschlagen werden. Dadurch unterliegt die gesamte Sonderzahlung direkt dem persönlichen Grenzsteuersatz, der bei progressivem Steuertarif höher liegt als der durchschnittliche Steuersatz.' },
    ],
    relatedSlugs: ['brutto-netto-rechner', 'abfindungsrechner', 'grenzsteuersatz-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: '§ 39b Abs. 3 EStG (Sonstige Bezüge)',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__39b.html',
      lastVerified: '2026-01-15',
    },
  },

  // 12. ABFINDUNGSRECHNER
  {
    id: 'abfindungsrechner',
    slug: 'abfindungsrechner',
    name: 'Abfindungsrechner (Fünftelregelung nach § 34 EStG)',
    shortName: 'Abfindungsrechner',
    category: 'steuern-gehalt',
    subcategory: 'Einkommensteuer & Tarif',
    metaTitle: 'Abfindungsrechner 2027: Fünftelregelung, Steuer & Netto',
    metaDescription: 'Wie viel Netto bleibt von der Abfindung? Einkommensteuer mit und ohne Fünftelregelung nach § 34 EStG für 2025 bis 2027 berechnen – mit Hinweis zur Steuererklärung seit 2025.',
    h1: 'Abfindungsrechner: Abfindung versteuern mit Fünftelregelung',
    shortDescription: 'Geben Sie Ihr zu versteuerndes Jahreseinkommen ohne Abfindung und die Brutto-Abfindung ein. Der Rechner zeigt die Einkommensteuer auf die Abfindung mit Fünftelregelung (§ 34 EStG), die Ersparnis gegenüber der normalen Besteuerung und die Netto-Abfindung für 2025 oder 2026.',
    searchKeywords: ['abfindungsrechner 2026', 'fünftelregelung rechner', 'abfindung versteuern', 'wie viel netto bleibt von abfindung', 'abfindungsrechner fünftelregelung', 'abfindung steuer rechner', '5tel regelung abfindung', 'abfindungsrechner 1/5 regelung', 'paragraph 34 estg abfindung rechner'],
    inputs: [
      {
        id: 'regularIncome',
        label: 'Reguläres Jahreseinkommen im Abfindungsjahr (zvE)',
        type: 'number',
        defaultValue: 45000,
        min: 0,
        step: 1000,
        unit: '€/Jahr',
      },
      {
        id: 'abfindung',
        label: 'Höhe der Brutto-Abfindung',
        type: 'number',
        defaultValue: 35000,
        min: 1000,
        step: 1000,
        unit: '€',
      },
      {
        id: 'taxYear',
        label: 'Abrechnungsjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025' },
        ],
      },
    ],
    calculate: calculateAbfindung,
    formula: 'Steuer = 5 · [ Tarif(Einkommen + Abfindung / 5) - Tarif(Einkommen) ]',
    formulaExplanation: 'Nach § 34 EStG wird die Steuerbelastung so berechnet, als würde die Abfindung über fünf Jahre gestreckt zufließen. Das dämpft den Progressionssprung erheblich.',
    workedExample: buildAbfindungWorkedExample(),
    quickReference: [
      {
        title: 'Wie viel Netto bleibt von der Abfindung? Beispiele 2026',
        content: buildAbfindungQuickReference(),
      },
    ],
    content: {
      intro: 'Wer seinen Arbeitsplatz verliert und eine Abfindung erhält, soll nicht durch eine extreme Progression bestraft werden. Die gesetzliche Fünftelregelung nach § 34 EStG mildert diesen Steuersprung ab.',
      sections: [
        {
          title: 'So funktioniert die Fünftelregelung',
          content: 'Das Finanzamt rechnet so, als würde die Abfindung über fünf Jahre verteilt zufließen:\n\n1. Einkommensteuer auf das reguläre zu versteuernde Einkommen **ohne** Abfindung ermitteln.\n2. Einkommensteuer auf das reguläre Einkommen **plus ein Fünftel** der Abfindung ermitteln.\n3. Die Differenz beider Beträge **mit fünf multiplizieren** – das ist die Steuer auf die Abfindung.\n\n`Steuer auf Abfindung = 5 × [Tarif(Einkommen + Abfindung ÷ 5) − Tarif(Einkommen)]`\n\nDie Ersparnis ist umso größer, je stärker die Abfindung Ihren Steuersatz in einem einzigen Jahr nach oben treiben würde. Liegt Ihr reguläres Einkommen bereits im Spitzensteuersatz, bringt die Fünftelregelung kaum noch einen Vorteil. Voraussetzung ist eine sogenannte Zusammenballung von Einkünften: Die Abfindung muss grundsätzlich in einem Kalenderjahr zufließen und Ihre Einkünfte in diesem Jahr gegenüber dem Normalfall erhöhen.',
        },
        {
          title: 'Seit 2025: Fünftelregelung erst über die Steuererklärung',
          content: 'Seit dem 1. Januar 2025 wendet der Arbeitgeber die Fünftelregelung beim Lohnsteuerabzug nicht mehr an (Änderung durch das Wachstumschancengesetz). Die Abfindung wird bei der Auszahlung zunächst regulär mit Lohnsteuer belegt. Die Steuerermäßigung nach § 34 EStG bleibt aber bestehen – Sie erhalten sie über die **Einkommensteuererklärung** für das Jahr der Auszahlung.\n\nPraktisch heißt das: Die Netto-Auszahlung auf Ihrem Konto kann zunächst niedriger sein als das Ergebnis dieses Rechners. Die Differenz bekommen Sie, sofern die Voraussetzungen erfüllt sind, mit dem Steuerbescheid zurück.',
        },
        {
          title: 'Wie hoch ist eine übliche Abfindung?',
          content: 'Einen allgemeinen gesetzlichen Anspruch auf eine Abfindung gibt es nicht. Sie entsteht meist durch einen Aufhebungsvertrag, einen gerichtlichen Vergleich oder nach § 1a KSchG bei betriebsbedingter Kündigung. Für den Fall des § 1a KSchG nennt das Gesetz **0,5 Monatsverdienste je Beschäftigungsjahr**; diese Faustformel wird häufig auch in Verhandlungen als Ausgangspunkt genutzt.\n\nBeispiel: 4.000 € Bruttomonatsgehalt und 10 Beschäftigungsjahre → 0,5 × 4.000 € × 10 = 20.000 € Abfindung. Den Netto-Betrag dieser Summe berechnen Sie oben im Rechner.',
        },
        {
          title: 'Was der Rechner berücksichtigt – und was nicht',
          content: '- **Berücksichtigt:** Einkommensteuer-Grundtarif des gewählten Jahres (2025 oder 2026) mit und ohne Fünftelregelung.\n- **Nicht berücksichtigt:** Solidaritätszuschlag, Kirchensteuer, Splittingtarif bei Zusammenveranlagung, Progressionsvorbehalt (z. B. durch Arbeitslosengeld) sowie individuelle Abzüge.\n- **Sozialabgaben:** Auf eine echte Abfindung für den Verlust des Arbeitsplatzes fallen keine Beiträge zur Sozialversicherung an.\n\nDas Ergebnis ist eine Orientierung und ersetzt keine Steuerberatung.',
        },
      ],
      details: 'Wichtig: Auf echte Abfindungen wegen Beendigung des Arbeitsverhältnisses fallen keine gesetzlichen Sozialversicherungsbeiträge an, es wird ausschließlich Einkommensteuer fällig.',
    },
    faqs: [
      { question: 'Muss ich auf eine Abfindung Sozialabgaben zahlen?', answer: 'Nein. Auf eine echte Abfindung für den Verlust des Arbeitsplatzes fallen für Arbeitnehmer keine Renten-, Kranken-, Pflege- oder Arbeitslosenversicherungsbeiträge an (sofern keine privaten Sonderkonstellationen vorliegen).' },
      { question: 'Zieht der Arbeitgeber die Fünftelregelung noch bei der Auszahlung ab?', answer: 'Nein, seit 2025 nicht mehr. Der Arbeitgeber versteuert die Abfindung beim Lohnsteuerabzug regulär. Die Ermäßigung durch die Fünftelregelung erhalten Sie erst über Ihre Einkommensteuererklärung für das Jahr der Auszahlung.' },
      { question: 'Gibt es einen gesetzlichen Anspruch auf eine Abfindung bei Kündigung?', answer: 'Grundsätzlich nein. Ein Anspruch entsteht vor allem aus einem Aufhebungsvertrag, einem gerichtlichen Vergleich, nach § 1a KSchG bei betriebsbedingter Kündigung mit Abfindungsangebot, aus einem Sozialplan des Betriebsrats oder wenn das Arbeitsgericht das Arbeitsverhältnis auf Antrag gegen Abfindung auflöst (§§ 9, 10 KSchG).' },
      { question: 'Wie hoch ist die übliche Regelabfindung nach Kündigungsschutzgesetz?', answer: 'Für den Fall des § 1a KSchG beträgt sie 0,5 Monatsverdienste für jedes Beschäftigungsjahr. In Verhandlungen dient dieser Wert oft als Ausgangspunkt.' },
      { question: 'Kann ich den Rechner auch für frühere Jahre nutzen?', answer: 'Die Formel der Fünftelregelung ist dieselbe, aber der Einkommensteuertarif ändert sich jedes Jahr. Der Rechner enthält die Tarife für 2025 und 2026; für frühere Jahre weichen die Ergebnisse ab.' },
    ],
    relatedSlugs: ['einkommensteuerrechner', 'kuendigungsfrist-arbeitnehmer-rechner', 'arbeitslosengeld-1-rechner', 'bonus-netto-rechner', 'brutto-netto-rechner'],
    trustMeta: {
      lastReviewed: '2026-10-25',
      methodology: 'Fünftelregelung nach § 34 Abs. 1 EStG mit dem Einkommensteuer-Grundtarif des gewählten Jahres; Beispiele werden mit derselben Berechnungsfunktion erzeugt wie das Rechnerergebnis.',
    },
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: '§ 34 Abs. 1 EStG (Außerordentliche Einkünfte)',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__34.html',
      lastVerified: '2026-01-15',
    },
  },

  // 13. RENTEN-BRUTTO-NETTO-RECHNER
  {
    id: 'renten-brutto-netto-rechner',
    slug: 'renten-brutto-netto-rechner',
    name: 'Renten-Brutto-Netto-Rechner (Netto-Rente nach Abzügen)',
    shortName: 'Rentenrechner Netto',
    category: 'steuern-gehalt',
    subcategory: 'Sozialabgaben & Vorsorge',
    metaTitle: 'Renten-Brutto-Netto-Rechner 2027: Wie viel Netto-Rente bleibt übrig?',
    metaDescription: 'Berechnen Sie Ihre Nettorente 2027: Gesetzliche Brutto-Altersrente abzüglich KVdR, Pflegeversicherung und Einkommensteuer nach aktuellem Wachstumschancengesetz.',
    h1: 'Renten-Brutto-Netto-Rechner 2027 – Gesetzliche Altersrente nach Abzügen berechnen',
    shortDescription: 'Ermittelt das tatsächliche Netto aus der gesetzlichen Brutto-Altersrente nach Abzug von KVdR, PVdR und Einkommensteuer.',
    searchKeywords: ['renten brutto netto rechner', 'netto rente berechnen', 'abzüge rente kvdr', 'wie viel steuern auf rente 2026', 'rentenfreibetrag 2026 tabelle', 'rentenbesteuerung wachstumschancengesetz'],
    inputs: [
      {
        id: 'grossPension',
        label: 'Monatliche Brutto-Altersrente',
        type: 'number',
        defaultValue: 1800,
        min: 0,
        step: 50,
        unit: '€',
      },
      {
        id: 'retirementYear',
        label: 'Jahr des Renteneintritts (Kohorte)',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027 (Besteuerungsanteil 84,5 % nach § 22 EStG)' },
          { value: '2026', label: '2026 (Besteuerungsanteil 84,0 %)' },
          { value: '2025', label: '2025 (Besteuerungsanteil 83,5 %)' },
          { value: '2024', label: '2024 (Besteuerungsanteil 83,0 %)' },
          { value: '2023', label: '2023 (Besteuerungsanteil 82,5 %)' },
          { value: '2022', label: '2022 (Besteuerungsanteil 82,0 %)' },
          { value: '2021', label: '2021 (Besteuerungsanteil 81,0 %)' },
          { value: '2020', label: '2020 (Besteuerungsanteil 80,0 %)' },
          { value: '2015', label: '2015 (Besteuerungsanteil 70,0 %)' },
          { value: '2010', label: '2010 (Besteuerungsanteil 60,0 %)' },
          { value: '2005', label: '2005 oder früher (Besteuerungsanteil 50,0 %)' },
        ],
      },
      {
        id: 'additionalHealthRate',
        label: 'Kassenindividueller Zusatzbeitrag der Krankenkasse in %',
        type: 'number',
        defaultValue: 2.9,
        min: 0,
        max: 6,
        step: 0.1,
        unit: '%',
        helpText: 'Amtlicher durchschnittlicher Zusatzbeitrag 2026: 2,9 % (vom BMG festgelegt als Orientierungswert, nicht der individuelle Satz jeder Kasse). Ihr tatsächlicher Kassenbeitrag kann abweichen und auch 0 % betragen. Wird nach § 249a SGB V je zur Hälfte von Ihnen und der Rentenversicherung getragen.',
      },
      {
        id: 'careInsuranceOption',
        label: 'Pflegeversicherung (PVdR, § 55 SGB XI)',
        type: 'select',
        defaultValue: '1_child',
        options: [
          { value: '1_child', label: '1 Kind / lebenslange Elterneigenschaft (3,60 % regulärer Beitragssatz)' },
          { value: 'childless', label: 'Kinderlos ab 23 Jahren (4,20 % inkl. 0,60 % Beitragszuschlag)' },
          { value: '2_children', label: '2 Kinder unter 25 Jahren (3,35 % ermäßigter Beitragssatz)' },
          { value: '3_children', label: '3 Kinder unter 25 Jahren (3,10 % ermäßigter Beitragssatz)' },
          { value: '4_children', label: '4 Kinder unter 25 Jahren (2,85 % ermäßigter Beitragssatz)' },
          { value: '5_plus_children', label: '5 oder mehr Kinder unter 25 Jahren (2,60 % Mindestsatz)' },
          { value: 'childless_exempt', label: 'Kinderlos, vor 1940 geboren / unter 23 (3,60 % ohne Zuschlag)' },
        ],
      },
    ],
    calculate: calculateRenteBruttoNetto,
    formula: 'Netto-Rente = Brutto-Rente - KVdR (7,3 % + halber Zusatzbeitrag) - PVdR (nach § 55 SGB XI) - Einkommensteuer',
    formulaExplanation: 'Von der gesetzlichen Rente werden Krankenversicherungsbeiträge (KVdR, paritätisch bezuschusst nach § 249a SGB V) und Pflegeversicherungsbeiträge (PVdR, allein vom Rentner) einbehalten. Der steuerpflichtige Teil richtet sich nach dem Kohortenprinzip (§ 22 EStG).',
    workedExample: {
      title: 'Beispiel: 1.800 € Brutto-Rente bei Rentenbeginn 2026',
      description: `Bei einer monatlichen Brutto-Altersrente von 1.800 € (Renteneintritt 2026, 1 Kind, durchschnittlicher Zusatzbeitrag 2,9 %) werden ${rbSec(RB_EX, 'kvdr')} für die KVdR (8,75 % = 7,3 % + 1,45 %) und ${rbSec(RB_EX, 'pvdr')} für die Pflegeversicherung (3,60 %) einbehalten. Der monatliche Auszahlungsbetrag vor Steuern beträgt ${rbSec(RB_EX, 'payoutAfterSocial')}. (Für Kinderlose mit 4,20 % PVdR: ${rbSec(RB_EX_CHILDLESS, 'pvdr')} Pflegebeitrag und ${rbSec(RB_EX_CHILDLESS, 'payoutAfterSocial')} Auszahlung vor Steuern). Steuerpflichtig sind 84,0 % der Jahresrente (§ 22 EStG); davon gehen die Kranken- und Pflegebeiträge, 102 € Werbungskosten-Pauschbetrag und 36 € Sonderausgaben-Pauschbetrag ab. Die Einkommensteuer darauf beträgt rund ${rbSec(RB_EX, 'est')} im Monat, es verbleibt ein kalkulatorisches Netto von ${RB_EX.primary.formattedValue}.`,
      inputs: RB_INPUTS,
      resultSummary: `ca. ${RB_EX.primary.formattedValue} monatliche Netto-Rente`,
    },
    content: {
      intro: 'Vom Bruttobetrag der gesetzlichen Rente bleibt im Alter nicht alles auf dem Konto: Kranken- und Pflegeversicherungsbeiträge werden automatisch einbehalten, und immer mehr Senioren müssen ihre Rente versteuern.',
      details: 'Die monatlichen Abzüge gliedern sich in gesetzliche Sozialabgaben und Einkommensteuer: Bei der Krankenversicherung der Rentner (KVdR) trägt die Rentenversicherung die Hälfte des allgemeinen Beitragssatzes (7,3 %) sowie des kassenindividuellen Zusatzbeitrags (§ 249a SGB V). Den Beitrag zur Pflegeversicherung (PVdR nach § 55 SGB XI: 3,60 % für Eltern mit 1 Kind, 4,20 % für Kinderlose ab 23 Jahren, gestaffelte Abschläge von 3,35 % bis 2,60 % bei mehreren Kindern unter 25 Jahren) zahlt der Rentner allein. Die Besteuerung richtet sich nach dem Renteneintrittsjahr (§ 22 EStG): Durch das Wachstumschancengesetz steigt der Besteuerungsanteil ab 2023 nur noch um 0,5 Prozentpunkte pro Jahr und beträgt 84,0 % für die Kohorte 2026. Der verbleibende Rentenfreibetrag in Euro wird im Folgejahr des Rentenbeginns festgeschrieben. Prüfen Sie auch Ihre steuerliche Situation mit dem [Einkommensteuerrechner](/rechner/einkommensteuerrechner/) oder vergleichen Sie aktive Gehälter mit unserem [Brutto-Netto-Rechner](/rechner/brutto-netto-rechner/) und dem [Teilzeit-Gehaltsrechner](/rechner/teilzeit-gehaltsrechner/).',
    },
    faqs: [
      { question: 'Welche Abzüge werden direkt von der gesetzlichen Rente einbehalten?', answer: 'Die gesetzliche Rentenversicherung zieht vor der monatlichen Überweisung die Beiträge zur Krankenversicherung der Rentner (KVdR, 7,3 % zzgl. halber kassenindividueller Zusatzbeitrag) und zur sozialen Pflegeversicherung (PVdR, 3,60 % bis 4,20 % je nach Elterneigenschaft nach § 55 SGB XI) direkt ab. Die Einkommensteuer wird nicht direkt einbehalten, sondern im Rahmen der jährlichen Steuererklärung abgerechnet.' },
      { question: 'Wie hoch ist der steuerpflichtige Rentenanteil bei Renteneintritt im Jahr 2026?', answer: 'Für Neurentner des Jahres 2026 beträgt der amtliche Besteuerungsanteil nach § 22 EStG genau 84,0 % (16,0 % Rentenfreibetrag). Die Bundesregierung hat den Anstieg ab 2023 durch das Wachstumschancengesetz auf 0,5 Prozentpunkte jährlich halbiert.' },
      { question: 'Wie hoch ist der kassenindividuelle Zusatzbeitrag in der KVdR?', answer: 'Der amtliche durchschnittliche Zusatzbeitrag für 2026 liegt bei 2,9 % (Bekanntmachung des BMG / Schätzerkreis). Nach § 249a SGB V übernimmt die Deutsche Rentenversicherung hiervon exakt die Hälfte (1,45 %), sodass der Rentner zusammen mit dem halben allgemeinen Beitragssatz (7,3 %) insgesamt 8,75 % für die Krankenversicherung entrichtet. Der individuelle Satz der eigenen Krankenkasse kann hiervon abweichen und auch 0 % betragen.' },
      { question: 'Muss jeder Rentner eine Einkommensteuererklärung abgeben?', answer: 'Nein, erst wenn der steuerpflichtige Teil der Rente zusammen mit weiteren Einkünften (z. B. Betriebsrente, Mieteinnahmen, Zinsen) nach Abzug von Sonderausgaben den jährlichen Grundfreibetrag (12.348 € für Alleinstehende im Jahr 2026) übersteigt, entsteht eine Steuerpflicht.' },
      { question: 'Was verändert das Wachstumschancengesetz bei der Rentenbesteuerung?', answer: 'Ursprünglich sollte die Rente bereits ab 2040 zu 100 Prozent besteuert werden. Durch das Wachstumschancengesetz wurde der jährliche Anstieg ab 2023 auf 0,5 Prozentpunkte verlangsamt, sodass die Vollbesteuerung erst für den Rentenjahrgang 2058 erreicht wird. Der langsamere Anstieg soll eine doppelte Besteuerung von Beiträgen und Renten vermeiden, die der Bundesfinanzhof 2021 für spätere Jahrgänge als Risiko beschrieben hatte.' },
    ],
    relatedSlugs: ['brutto-netto-rechner', 'einkommensteuerrechner', 'teilzeit-gehaltsrechner', 'sozialabgaben-rechner', 'kirchensteuer-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: '§ 22 EStG (Wachstumschancengesetz) & Deutsche Rentenversicherung',
      sourceUrl: 'https://www.gesetze-im-internet.de/estg/__22.html',
      lastVerified: '2026-10-01',
    },
    trustMeta: {
      legalBasis: 'Einkommensteuergesetz (§ 22, § 32a, § 10 EStG), SGB V (§ 247, § 249a) & SGB XI (§ 55)',
      sourceName: 'Deutsche Rentenversicherung / Gesetze im Internet',
      sourceUrl: 'https://rvrecht.deutsche-rentenversicherung.de/SharedDocs/rvRecht/07_AktuelleWerte/H-N/awert_kvdrpvdr.html',
      lastReviewed: '2026-10-01',
      limitations: [
        'Die Einkommensteuer wird nicht an der Quelle einbehalten; die tatsächliche Steuerschuld wird erst im Rahmen der jährlichen Einkommensteuerveranlagung festgesetzt.',
        'Für Renteneintritte vor 2026 wird der Rentenfreibetrag im Folgejahr des Rentenbeginns in Euro festgeschrieben und spätere Rentenanpassungen voll besteuert. Der Rechner verwendet eine vereinfachte Kohortenberechnung.',
        'Zusätzliche Einkünfte (Betriebsrenten, private Renten, Vermietung, Kapitalerträge) sind gesondert in der Steuererklärung zu deklarieren.',
      ],
    },
    legalFootnotes: [
      {
        index: 1,
        citation: '§ 22 Nr. 1 Satz 3 Buchst. a Doppelbuchst. aa EStG',
        text: 'Amtliche Kohortentabelle für den Besteuerungsanteil von Leibrenten (84,0 % für das Renteneintrittsjahr 2026 nach dem Wachstumschancengesetz).',
        url: 'https://www.gesetze-im-internet.de/estg/__22.html',
        effectiveDate: '01.01.2026',
        reviewedDate: '01.10.2026',
      },
      {
        index: 2,
        citation: '§ 247 i. V. m. § 249a SGB V',
        text: 'Krankenversicherung der Rentner (KVdR): Tragung des allgemeinen Beitragssatzes (7,3 %) und des kassenindividuellen Zusatzbeitrags je zur Hälfte durch Rentner und Rentenversicherung.',
        url: 'https://www.gesetze-im-internet.de/sgb_5/__247.html',
        effectiveDate: '01.01.2026',
        reviewedDate: '01.10.2026',
      },
      {
        index: 3,
        citation: '§ 55 SGB XI',
        text: 'Beitragssatz zur sozialen Pflegeversicherung der Rentner (PVdR): 3,60 % Grundbeitrag, 4,20 % für kinderlose Rentner ab 23 Jahren, gestaffelte Beitragsabschläge von je 0,25 Punkten vom 2. bis 5. Kind unter 25 Jahren.',
        url: 'https://www.gesetze-im-internet.de/sgb_11/__55.html',
        effectiveDate: '01.01.2026',
        reviewedDate: '01.10.2026',
      },
      {
        index: 4,
        citation: '§ 10 Abs. 1 Nr. 3 EStG',
        text: 'Abzugsfähigkeit der tatsächlichen Beiträge zur Basiskranken- und gesetzlichen Pflegeversicherung als Sonderausgaben bei der Einkommensteuer.',
        url: 'https://www.gesetze-im-internet.de/estg/__10.html',
        effectiveDate: '01.01.2026',
        reviewedDate: '01.10.2026',
      },
      {
        index: 5,
        citation: '§ 32a EStG',
        text: 'Einkommensteuertarif mit steuerfreiem Grundfreibetrag von 12.348 € für das Veranlagungsjahr 2026.',
        url: 'https://www.gesetze-im-internet.de/estg/__32a.html',
        effectiveDate: '01.01.2026',
        reviewedDate: '01.10.2026',
      },
    ],
  },

  // 14. UMSATZSTEUERRECHNER
  // 15. GEWERBESTEUERRECHNER
  {
    id: 'gewerbesteuer-rechner',
    slug: 'gewerbesteuer-rechner',
    name: 'Gewerbesteuerrechner: Gewerbesteuer mit Hebesatz berechnen',
    shortName: 'Gewerbesteuerrechner',
    category: 'steuern-gehalt',
    subcategory: 'Einkommensteuer & Tarif',
    metaTitle: 'Gewerbesteuerrechner: Gewerbesteuer mit Hebesatz berechnen',
    metaDescription: 'Berechne die voraussichtliche Gewerbesteuer aus Gewerbeertrag, Rechtsform und kommunalem Hebesatz – mit transparentem Rechenweg.',
    h1: 'Gewerbesteuerrechner für Unternehmen in Deutschland',
    shortDescription: 'Ermittelt die Gewerbesteuer für Einzelunternehmen, Personengesellschaften und GmbHs unter Berücksichtigung von Freibetrag (24.500 € vs. 0 €) und Hebesatz.',
    searchKeywords: [
      'gewerbesteuerrechner',
      'gewerbesteuer berechnen',
      'hebesatz gewerbesteuer',
      'steuermessbetrag gewerbesteuer',
      'gewerbesteuer gmbh freibetrag',
      'gewerbesteuer einzelunternehmen',
    ],
    inputs: [
      {
        id: 'taxYear',
        label: 'Veranlagungsjahr',
        type: 'select',
        defaultValue: currentTaxYear(),
        options: [
          { value: '2027', label: '2027' },
          { value: '2026', label: '2026' },
          { value: '2025', label: '2025 (Vorjahr)' },
        ],
      },
      {
        id: 'legalForm',
        label: 'Rechtsform des Unternehmens',
        type: 'select',
        defaultValue: 'einzelunternehmen',
        options: [
          { value: 'einzelunternehmen', label: 'Einzelunternehmen / Gewerbetreibender / e. K.' },
          { value: 'personengesellschaft', label: 'Personengesellschaft (GbR, OHG, KG, GmbH & Co. KG)' },
          { value: 'kapitalgesellschaft', label: 'Kapitalgesellschaft (GmbH, UG haftungsbeschränkt, AG)' },
          { value: 'sonstige', label: 'Verein / sonstige juristische Person (§ 11 Abs. 1 Satz 3 Nr. 2 GewStG)' },
        ],
      },
      {
        id: 'gewerbeertrag',
        label: 'Gewerbeertrag laut eigener Ermittlung oder Bescheid',
        type: 'number',
        defaultValue: 50000,
        min: 0,
        step: 1000,
        unit: '€',
        helpText: 'Steuerlicher Gewerbeertrag nach Hinzurechnungen (§ 8) und Kürzungen (§ 9) – nicht identisch mit Reingewinn',
      },
      {
        id: 'hebesatz',
        label: 'Kommunaler Gewerbesteuer-Hebesatz',
        type: 'number',
        defaultValue: 400,
        min: 200,
        max: 1000,
        step: 5,
        unit: '%',
        helpText: 'Hebesatz Ihrer Betriebsstättengemeinde (gesetzlicher Mindestsatz in Deutschland: 200 %)',
      },
    ],
    calculate: calculateGewerbesteuer,
    formula: 'Gewerbesteuer = (Gewerbeertrag abgerundet auf 100 € - Freibetrag) × 3,5 % Steuermesszahl × (Hebesatz / 100)',
    formulaExplanation: 'Nach §§ 11 und 16 GewStG wird der Gewerbeertrag auf volle 100 € abgerundet. Für natürliche Personen und Personengesellschaften gilt ein Freibetrag von 24.500 € (für Kapitalgesellschaften: 0 €). Der verbleibende Betrag wird mit der Steuermesszahl von 3,5 % multipliziert (Steuermessbetrag) und mit dem kommunalen Hebesatz der Betriebsstättengemeinde multipliziert.',
    workedExample: {
      title: 'Beispiel: Einzelunternehmen mit 50.000 € Gewerbeertrag bei 400 % Hebesatz',
      description: 'Eingegebener Gewerbeertrag: 50.000,00 €. Abgerundet auf volle 100 €: 50.000,00 €. Gesetzlicher Freibetrag (§ 11 Abs. 1 GewStG): 24.500,00 €. Verbleibender steuerpflichtiger Betrag: 25.500,00 €. Steuermessbetrag bei 3,5 %: 25.500 € × 0,035 = 892,50 €. Kommunaler Hebesatz: 400 %. Gewerbesteuer: 892,50 € × 4,00 = 3.570,00 € (effektive Belastung: 7,14 % des Gewerbeertrags). Vergleich für eine GmbH mit demselben Ertrag von 50.000 €: Da für Kapitalgesellschaften kein Freibetrag gilt, beträgt der Steuermessbetrag 50.000 € × 0,035 = 1.750,00 € und die Gewerbesteuer beim Hebesatz von 400 % genau 7.000,00 €.',
      inputs: {
        taxYear: '2026',
        legalForm: 'einzelunternehmen',
        gewerbeertrag: 50000,
        hebesatz: 400,
      },
      resultSummary: '3.570,00 € Gewerbesteuer (bei GmbH: 7.000,00 €)',
    },
    content: {
      intro: 'Mit unserem kostenlosen Gewerbesteuerrechner ermitteln Gewerbetreibende, Personengesellschaften und Kapitalgesellschaften die voraussichtliche Gewerbesteuer anhand von Gewerbeertrag, Rechtsform und dem individuellen Hebesatz der Gemeinde.',
      sections: [
        {
          title: 'Was der Gewerbeertrag bedeutet (Unterschied zum Gewinn)',
          content: 'Der steuerliche Gewerbeertrag nach § 7 GewStG ist nicht identisch mit dem bilanziellen Gewinn oder dem Ergebnis der Einnahmen-Überschuss-Rechnung (EÜR). Ausgangspunkt ist zwar der Gewinn aus Gewerbebetrieb, dieser wird jedoch nach den Vorschriften des Gewerbesteuergesetzes modifiziert:\n- **Gesetzliche Hinzurechnungen (§ 8 Nr. 1 GewStG)**: Ein Viertel der Summe aus Finanzierungsanteilen wird dem Gewinn wieder hinzugerechnet, soweit diese Summe 200.000 Euro übersteigt. In die Summe gehen Schuldzinsen voll ein, Mieten und Pachten für bewegliche Wirtschaftsgüter zu einem Fünftel und für Immobilien wie Geschäftsräume zur Hälfte. Effektiv werden also 25 % der Zinsen, 5 % der Leasingraten für bewegliche Güter und 12,5 % der Geschäftsraummiete über dem Freibetrag hinzugerechnet.\n- **Gesetzliche Kürzungen (§ 9 GewStG)**: Bestimmte Beträge werden abgezogen, um Doppelbelastungen zu vermeiden, etwa für betrieblichen Grundbesitz (§ 9 Nr. 1 GewStG) oder für Gewinnanteile aus Beteiligungen.\n- **Gewerbeverlustabzug (§ 10a GewStG)**: Vorjahresverluste mindern den aktuellen Gewerbeertrag.\n\nTragen Sie in den Rechner stets den bereits bereinigten Gewerbeertrag laut Buchhaltung, Steuerberater oder Gewerbesteuermessbescheid ein.',
        },
        {
          title: 'Wie der Hebesatz das Ergebnis verändert',
          content: 'Die Gewerbesteuer ist eine Realsteuer und die wichtigste originäre Einnahmequelle der deutschen Städte und Gemeinden. Jede Kommune bestimmt den Hebesatz autonom durch Satzung (§ 16 GewStG):\n- **Gesetzliche Untergrenze**: Nach § 16 Abs. 4 Satz 2 GewStG darf der Hebesatz 200 Prozent nicht unterschreiten (Verhinderung von Gewerbesteueroasen).\n- **Bundesweiter Durchschnitt**: Laut Statistischem Bundesamt lag der durchschnittliche Hebesatz aller Gemeinden 2024 bei 409 Prozent.\n- **Spitzenwerte in Metropolen**: Städte wie München (490 %), Frankfurt am Main (460 %) oder Köln (475 %) erheben höhere Sätze als ländliche Kommunen.',
        },
        {
          title: 'Einzelunternehmen/Personengesellschaft versus GmbH',
          content: 'Die Rechtsform hat einen entscheidenden Einfluss auf die Gewerbesteuerhöhe:\n- **Einzelunternehmen und Personengesellschaften (GbR, OHG, KG)**: Ihnen steht nach § 11 Abs. 1 Satz 3 Nr. 1 GewStG ein gesetzlicher Freibetrag von **24.500 Euro** pro Jahr zu. Bis zu einem abgerundeten Gewerbeertrag von 24.500 Euro fällt überhaupt keine Gewerbesteuer an.\n- **Kapitalgesellschaften (GmbH, UG haftungsbeschränkt, AG)**: Für Kapitalgesellschaften gewährt das Gewerbesteuergesetz **keinen Freibetrag**. Ab dem ersten Euro steuerpflichtigen Gewerbeertrags fällt die volle Steuermesszahl von 3,5 % an.',
        },
        {
          title: 'Schritt-für-Schritt-Rechenweg',
          content: 'Die Berechnung der Gewerbesteuer folgt einer festen gesetzlichen Reihenfolge:\n1. **Gewerbeertrag abrunden (§ 11 Abs. 1 Satz 3 GewStG)**: Der Betrag wird auf volle 100 Euro nach unten abgerundet (z. B. werden 50.099 € zu 50.000 €).\n2. **Freibetrag abziehen**: Bei Einzelunternehmen und Personengesellschaften werden 24.500 Euro abgezogen.\n3. **Steuermessbetrag ermitteln (§§ 11, 14 GewStG)**: Der gekürzte Betrag wird mit der Steuermesszahl von 3,5 Prozent multipliziert.\n4. **Hebesatz anwenden (§ 16 GewStG)**: Der Steuermessbetrag wird mit dem Hebesatz der Gemeinde multipliziert.',
        },
        {
          title: 'Einkommensteuer-Ermäßigung nach § 35 EStG',
          content: 'Für natürliche Personen und Mitunternehmer von Personengesellschaften mildert das Einkommensteuerrecht die Gewerbesteuerbelastung durch die Steuerermäßigung nach § 35 EStG ab:\n- Das bis zu **4,0-fache des Gewerbesteuermessbetrags** kann unter bestimmten Voraussetzungen auf die persönliche Einkommensteuer angerechnet werden.\n- **Wichtig**: Diese Anrechnung mindert nicht die Gewerbesteuer, die Sie an die Stadtkasse zahlen müssen! Die Gewerbesteuer ist in voller Höhe fällig. Die Entlastung greift erst im Rahmen Ihres persönlichen Einkommensteuerbescheids und ist auf die tatsächlich auf die gewerblichen Einkünfte entfallende tarifliche Einkommensteuer begrenzt.',
        },
      ],
      details: 'Möchten Sie weitere Steuern und Firmenkennzahlen ermitteln? Nutzen Sie unseren [Einkommensteuerrechner](/rechner/einkommensteuerrechner/), den [Umsatzsteuerrechner](/rechner/mwst-rechner/) sowie den [Deckungsbeitragsrechner](/rechner/deckungsbeitrag-rechner/).',
    },
    faqs: [
      { question: 'Müssen Freiberufler Gewerbesteuer zahlen?', answer: 'Nein. Einkünfte aus freiberuflicher Tätigkeit (§ 18 EStG, z. B. Ärzte, Zahnärzte, Rechtsanwälte, Notare, Steuerberater, Architekten, Journalisten, Dolmetscher) sowie Einkünfte aus Land- und Forstwirtschaft (§ 13 EStG) unterliegen nicht der Gewerbesteuer.' },
      { question: 'Welcher Freibetrag gilt für meine Rechtsform?', answer: 'Einzelunternehmen und Personengesellschaften (GbR, OHG, KG, GmbH & Co. KG) erhalten einen Freibetrag von 24.500 Euro (§ 11 Abs. 1 Satz 3 Nr. 1 GewStG). Für Kapitalgesellschaften (GmbH, UG, AG) gibt es keinen Freibetrag. Für Vereine mit wirtschaftlichem Geschäftsbetrieb gilt ein Freibetrag von 5.000 Euro (§ 11 Abs. 1 Satz 3 Nr. 2 GewStG).' },
      { question: 'Was passiert, wenn der Gewerbeertrag negativ ist (Gewerbeverlust)?', answer: 'Bei einem negativen Gewerbeertrag fällt keine Gewerbesteuer an (0 Euro). Der festgestellte Gewerbeverlust wird vom Finanzamt gesondert festgestellt und kann nach § 10a GewStG in künftige Veranlagungszeiträume vorgetragen werden, um künftige Gewerbeerträge zu mindern.' },
      { question: 'Ist die Gewerbesteuer als Betriebsausgabe abziehbar?', answer: 'Nein. Seit dem Veranlagungszeitraum 2008 gilt nach § 4 Abs. 5b EStG ein striktes Abzugsverbot: Die Gewerbesteuer und die darauf entfallenden Nebenleistungen stellen keine abziehbaren Betriebsausgaben dar.' },
      { question: 'Wie wirkt sich die Gewerbesteueranrechnung nach § 35 EStG aus?', answer: 'Einzelunternehmer und Gesellschafter von Personengesellschaften können das 4,0-fache des Gewerbesteuermessbetrags (maximal die tatsächlich gezahlte Gewerbesteuer) von ihrer persönlichen Einkommensteuerschuld abziehen. Bei einem Hebesatz von rund 400 Prozent wird die Gewerbesteuer dadurch im Regelfall nahezu vollständig kompensiert, sofern ausreichend Einkommensteuer anfällt.' },
    ],
    relatedSlugs: ['einkommensteuerrechner', 'mwst-rechner', 'deckungsbeitrag-rechner', 'break-even-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'Gewerbesteuergesetz (§§ 7, 11, 14, 16 GewStG)',
      sourceUrl: 'https://www.gesetze-im-internet.de/gewstg/',
      lastVerified: '2026-01-15',
    },
  },
];
