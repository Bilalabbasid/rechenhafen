import { CalculatorDefinition } from '@/types/calculator';
import {
  calculateCompoundInterest,
  calculateSavingsTarget,
  calculateInflation,
  calculateReturn,
  calculateEmergencyFund,
  calculateSparplan,
} from '@/lib/calculators/finanzen';
import { formatNumber, formatCurrency, formatPercent } from '@/lib/formatters';

// ETF-Sparplan-Beispiel: dieselbe Rechnung wie der Rechner (Zinseszins monatlich mit Rendite minus TER).
const ETF_EX = (() => {
  const r = calculateCompoundInterest({ monthlyContribution: 250, initialAmount: 1000, annualRate: 7.0 - 0.2, compoundFrequency: '12', years: 20 });
  const find = (id: string) => Number(r.secondary?.find((s) => s.id === id)?.value ?? 0);
  return { end: Number(r.primary.value), deposits: find('totalDeposits'), gain: find('totalInterest') };
})();

export const FINANZEN_CALCULATORS: CalculatorDefinition[] = [
  {
    id: 'zinseszinsrechner',
    slug: 'zinseszinsrechner',
    name: 'Zinseszinsrechner',
    shortName: 'Zinseszins berechnen',
    category: 'finanzen',
    subcategory: 'Zinsen & Zinseszins',
    metaTitle: 'Zinseszinsrechner – Vermögenswachstum mit Sparrate berechnen',
    metaDescription: 'Berechnen Sie den Zinseszinseffekt: Startkapital, monatliche Sparrate, Zinsen & Laufzeit. Inklusive jährlicher Aufschlüsselung und Rendite.',
    h1: 'Zinseszinsrechner – Zinsen und Zinseszins mit Sparrate berechnen',
    shortDescription: 'Berechnet das Endkapital unter Berücksichtigung von Zinseszinsen, monatlichen Sparraten und Zinsintervallen.',
    searchKeywords: ['zinseszinsrechner', 'zinseszins berechnen', 'zinseszins formel', 'sparen zinsen rechner', 'vermögenswachstum', 'zinsrechner', 'zinsen berechnen', 'zinseszins rechner mit sparrate'],
    inputs: [
      { id: 'initialAmount', label: 'Startkapital', type: 'number', defaultValue: 10000, min: 0, step: 100, unit: '€', helpText: 'Einmaliges Startguthaben (0 € bei reinem Ratensparen ohne Anfangskapital).' },
      { id: 'monthlyContribution', label: 'Monatliche Sparrate', type: 'number', defaultValue: 150, min: 0, step: 25, unit: '€', helpText: 'Monatliche Sparrate (0 € bei reiner Einmalanlage ohne laufende Einzahlungen).' },
      { id: 'annualRate', label: 'Zinssatz / Erwartete Rendite p.a.', type: 'number', defaultValue: 5.0, min: 0, max: 100, step: 0.1, unit: '%' },
      { id: 'years', label: 'Laufzeit in Jahren', type: 'number', defaultValue: 15, min: 1, max: 60, step: 1, unit: 'Jahre' },
      {
        id: 'compoundFrequency',
        label: 'Zinseszins-Intervall (Zinsgutschrift)',
        type: 'select',
        defaultValue: '12',
        options: [
          { value: '12', label: 'Monatlich' },
          { value: '4', label: 'Vierteljährlich (Quartal)' },
          { value: '2', label: 'Halbjährlich' },
          { value: '1', label: 'Jährlich' },
        ],
      },
      {
        id: 'depositTiming',
        label: 'Einzahlungszeitpunkt',
        type: 'select',
        defaultValue: 'end',
        options: [
          { value: 'end', label: 'Monatsende (nachschüssig, Standard)' },
          { value: 'start', label: 'Monatsanfang (vorschüssig)' },
        ],
      },
      { id: 'dynamicIncrease', label: 'Jährliche Sparratendynamik (optional)', type: 'number', defaultValue: 0, min: 0, max: 20, step: 0.5, unit: '%', helpText: 'Steigert die Sparrate jedes Jahr um diesen Prozentsatz' },
    ],
    calculate: calculateCompoundInterest,
    formula: 'Endkapital = Startkapital × (1 + r/n)^(n×t) + Sparrate × [ ((1 + r/n)^(n×t) - 1) / (r/n) ]',
    formulaExplanation: 'Der Zinseszins entsteht dadurch, dass gutgeschriebene Zinsen im nächsten Zeitraum wieder mitverzinst werden. Dadurch wächst das Guthaben über die Zeit exponentiell.',
    workedExample: {
      title: 'Beispiel: 10.000 € Start + 150 € mtl. bei 5 % über 15 Jahre',
      description: 'Eingezahltes Eigenkapital: 37.000 €. Endvermögen bei monatlicher Zinsgutschrift und Einzahlung am Monatsende: ca. 61.230 €. Zinsertrag: ca. 24.230 €.',
      inputs: { initialAmount: 10000, monthlyContribution: 150, annualRate: 5.0, years: 15, compoundFrequency: '12' },
      resultSummary: '61.230,38 € (über 24.000 € Zinsgewinn)',
    },
    content: {
      intro: 'Der Zinseszinseffekt beschreibt das exponentielle Vermögenswachstum, wenn erwirtschaftete Zinsen oder Erträge reinvestiert werden und in den Folgeperioden selbst Zinsen abwerfen.',
      details: 'In der Bundesrepublik Deutschland existiert kein gesetzlich vorgeschriebener Einheitszinssatz oder einheitlicher Zinsturnus für Spar- und Anlageprodukte. Je nach Finanzprodukt und Kreditinstitut unterscheiden sich Zinsgutschriftintervalle (monatlich, quartalsweise oder jährlich) sowie Zinsberechnungskonventionen (z. B. deutsche Zinsmethode 30/360 oder act/360). Nach der Preisangabenverordnung (PAngV) müssen Banken den effektiven Jahreszins transparent ausweisen. Beachten Sie, dass die Ergebnisse dieses Rechners Vorsteuer-Werte darstellen: Zinserträge unterliegen grundsätzlich der Kapitalertragsteuer (25 % Abgeltungsteuer zzgl. Solidaritätszuschlag und ggf. Kirchensteuer nach § 32d EStG), soweit sie den Sparer-Pauschbetrag (§ 20 Abs. 9 EStG: 1.000 € für Alleinstehende / 2.000 € für Verheiratete) übersteigen.',
    },
    faqs: [
      { question: 'Was ist die 72er-Regel für den Zinseszins?', answer: 'Teilt man 72 durch den jährlichen Zinssatz, erhält man näherungsweise die Jahre bis zur Verdopplung des Kapitals (z. B. bei 6 % p.a.: 72 / 6 = 12 Jahre).' },
      { question: 'Wie wirkt sich die Häufigkeit der Zinsgutschrift aus?', answer: 'Je häufiger Zinsen gutgeschrieben werden (monatlich oder vierteljährlich statt jährlich), desto schneller entfaltet der Zinseszins seine Wirkung, da unterjährige Zinsen bereits in den Folgemonaten mitverzinst werden (effektiver Jahreszins steigt).' },
      { question: 'Werden Steuern auf die erwirtschafteten Zinsen automatisch abgezogen?', answer: 'In diesem Rechner werden Brutto-Ergebnisse vor Steuern dargestellt. In der Praxis führt die depotführende Bank in Deutschland bei Überschreiten des Sparer-Pauschbetrags 25 % Abgeltungsteuer plus 5,5 % Soli (zusammen 26,375 %) automatisch an das Finanzamt ab. Berechnen Sie Ihren exakten Steuerabzug und Netto-Zinsertrag mit unserem [Kapitalertragsteuer-Rechner](/rechner/kapitalertragsteuer-rechner/) und verwalten Sie Ihren Freibetrag mit dem [Freistellungsauftrag-Rechner](/rechner/freistellungsauftrag-rechner/).' },
      { question: 'Wie berechnet man den Zinseszins?', answer: 'Für eine Einmalanlage gilt K_n = K_0 · (1 + p / 100)^n: Startkapital mal (1 plus Zinssatz) hoch Anzahl der Jahre. 10.000 € bei 5 % über 10 Jahre ergeben 10.000 · 1,05^10 = 16.288,95 €. Davon sind 5.000 € einfache Zinsen und 1.288,95 € Zinseszinsen.' },
    ],
    relatedSlugs: ['sparrechner', 'sparzielrechner', 'etf-sparplan-rechner', 'kapitalertragsteuer-rechner', 'freistellungsauftrag-rechner', 'renditerechner', 'inflationsrechner', 'verdopplungszeit-rechner'],
    isTimeSensitive: true,
    timeSensitiveMeta: {
      year: 2026,
      source: 'Finanzmathematische Standards & Preisangabenverordnung (PAngV)',
      sourceUrl: 'https://www.gesetze-im-internet.de/pangv_2022/',
      lastVerified: '2026-10-01',
    },
    trustMeta: {
      methodology: 'Diskrete Zinseszinsberechnung mit exponentiellem Zins- und Ratensparmodell.',
      assumptions: [
        'Konstanter Nominalzinssatz über die gesamte gewählte Laufzeit',
        'Regelmäßige Einzahlung gemäß gewähltem Modus (vorschüssig oder nachschüssig)',
        'Berechnung vor Steuern und ohne individuelle Transaktions- oder Depotentgelte',
      ],
      limitations: [
        'Tatsächliche Marktzinsen, Fondskosten oder Kursgewinnschwankungen können variieren.',
        'Zinserträge unterliegen bei Überschreiten des Sparer-Pauschbetrags der Kapitalertragsteuer (§ 32d EStG).',
      ],
      sourceName: 'Gesetze im Internet / Deutsche Bundesbank',
      sourceUrl: 'https://www.gesetze-im-internet.de/pangv_2022/',
      lastReviewed: '2026-10-01',
    },
    legalFootnotes: [
      {
        index: 1,
        citation: '§ 6 Preisangabenverordnung (PAngV)',
        text: 'Gesetzliche Transparenzvorschriften für die Angabe von Zinssätzen, unterjährigen Zinseszinsperioden und effektiven Jahreszinsen bei Finanzgeschäften.',
        url: 'https://www.gesetze-im-internet.de/pangv_2022/__6.html',
        effectiveDate: '01.01.2026',
        reviewedDate: '01.10.2026',
      },
      {
        index: 2,
        citation: '§ 20 Abs. 9 i. V. m. § 32d EStG',
        text: 'Besteuerung von Zinserträgen über dem Sparer-Pauschbetrag (1.000 € / 2.000 €) mit pauschaler Abgeltungsteuer (25 % zzgl. Soli und ggf. Kirchensteuer).',
        url: 'https://www.gesetze-im-internet.de/estg/__20.html',
        effectiveDate: '01.01.2026',
        reviewedDate: '01.10.2026',
      },
    ],
  },
  {
    id: 'etf-sparplan-rechner',
    slug: 'etf-sparplan-rechner',
    name: 'ETF-Sparplan-Rechner (Vermögensaufbau & Kosten)',
    shortName: 'ETF-Sparplan-Rechner',
    category: 'finanzen',
    subcategory: 'Sparen & Vermögensaufbau',
    metaTitle: 'ETF-Sparplan Rechner – Rendite, Endvermögen',
    metaDescription: 'Berechnen Sie das Endvermögen Ihres ETF-Sparplans (z.B. MSCI World). Berücksichtigt monatliche Sparrate, Rendite, TER-Kostenquote und Laufzeit.',
    h1: 'ETF-Sparplan Rechner – Langfristiger Vermögensaufbau',
    shortDescription: 'Berechnet die Wertentwicklung eines ETF-Sparplans unter Abzug der laufenden Fondskosten (TER).',
    searchKeywords: ['etf sparplan rechner', 'msci world sparplan rechner', 'etf rendite berechnen', 'etf vermögensaufbau rechner'],
    inputs: [
      { id: 'monthlyContribution', label: 'Monatliche ETF-Sparrate', type: 'number', defaultValue: 250, min: 0, step: 25, unit: '€', helpText: 'Regelmäßige Sparrate (0 € für reine Einmalanlagen ohne monatliche Sparrate).' },
      { id: 'initialAmount', label: 'Einmalige Anfangsinvestition', type: 'number', defaultValue: 1000, min: 0, step: 500, unit: '€', helpText: 'Einmaliges Startkapital (0 € bei reinem Ratensparen).' },
      { id: 'annualRate', label: 'Erwartete Marktrendite p.a.', type: 'number', defaultValue: 7.0, min: 0, max: 20, step: 0.5, unit: '%', helpText: 'Beispielwert, keine Prognose: Künftige Renditen sind nicht garantiert. Rechnen Sie zum Vergleich auch mit niedrigeren Werten.' },
      { id: 'terPercent', label: 'Laufende Kosten des ETFs (TER)', type: 'number', defaultValue: 0.20, min: 0, max: 2, step: 0.05, unit: '%', helpText: 'Breit gestreute World-ETFs: ca. 0,15 % bis 0,25 %' },
      { id: 'years', label: 'Anlagehorizont in Jahren', type: 'number', defaultValue: 20, min: 1, max: 50, step: 1, unit: 'Jahre' },
    ],
    calculate: (inputs) => {
      const rawAnnualRate = inputs.annualRate !== undefined && inputs.annualRate !== null && String(inputs.annualRate).trim() !== ''
        ? parseFloat(inputs.annualRate)
        : 7.0;
      const grossRate = !isNaN(rawAnnualRate) ? Math.max(0, rawAnnualRate) : 7.0;

      const rawTer = inputs.terPercent !== undefined && inputs.terPercent !== null && String(inputs.terPercent).trim() !== ''
        ? parseFloat(inputs.terPercent)
        : 0.20;
      const ter = !isNaN(rawTer) ? Math.max(0, rawTer) : 0.20;

      const netRate = Math.max(0, grossRate - ter);
      const res = calculateCompoundInterest({ ...inputs, annualRate: netRate, compoundFrequency: '12' });
      return {
        ...res,
        primary: { id: 'etfEnd', label: 'Voraussichtliches Endvermögen (nach TER)', value: res.primary.value, formattedValue: res.primary.formattedValue, highlight: true },
        summaryText: `Nach ${inputs.years} Jahren ETF-Sparen beläuft sich Ihr Depotwert bei einer Nettorendite von ${formatPercent(netRate, 2)} (nach Abzug von ${formatPercent(ter, 2)} TER) auf ca. ${res.primary.formattedValue}.`,
      };
    },
    formula: 'Netto-Rendite = Marktrendite - Gesamtkostenquote (TER)',
    formulaExplanation: 'Zinseszinsrechnung auf monatlicher Basis mit um die TER reduzierter Effektivrendite.',
    workedExample: {
      title: 'Beispiel: 250 € monatlich bei 7 % Beispielrendite und 0,2 % TER über 20 Jahre',
      description: `Eingezahlt: ${formatCurrency(ETF_EX.deposits)}. Endvermögen: ${formatCurrency(ETF_EX.end)}. Erträge: ${formatCurrency(ETF_EX.gain)}. Vor Steuern und bei gleichbleibender Rendite.`,
      inputs: { monthlyContribution: 250, initialAmount: 1000, annualRate: 7.0, terPercent: 0.2, years: 20 },
      resultSummary: formatCurrency(ETF_EX.end),
    },
    content: {
      intro: 'Ein breit diversifizierter ETF-Sparplan (z. B. auf den MSCI World oder FTSE All-World) ermöglicht langfristigen Vermögensaufbau über regelmäßige monatliche Sparraten.',
      details: 'Der Rechner berücksichtigt die Gesamtkostenquote (TER) und eine von Ihnen gewählte, gleichbleibende Rendite. Echte Kurse schwanken; die eingegebene Rendite ist ein Beispielwert und keine Prognose. Berechnen Sie die steuerliche Belastung Ihrer Erträge und realisierten Kursgewinne mit unserem [Kapitalertragsteuer-Rechner](/rechner/kapitalertragsteuer-rechner/) und optimieren Sie Ihren Freibetrag mit dem [Freistellungsauftrag-Rechner](/rechner/freistellungsauftrag-rechner/).',
    },
    faqs: [
      { question: 'Was bedeutet die Gesamtkostenquote (TER)?', answer: 'Die Total Expense Ratio (TER) beziffert die laufenden jährlichen Fondskosten (Management, Verwaltung), die direkt dem Fondsvermögen entnommen werden (typisch 0,07 % bis 0,25 % bei Standard-ETFs).' },
      { question: 'Gilt bei ETFs die steuerliche Teilfreistellung?', answer: 'Ja, nach § 20 InvStG sind bei Aktienfonds mit mindestens 51 % Aktienquote 30 Prozent aller Gewinne und Ausschüttungen von der Abgeltungsteuer freigestellt.' },
    ],
    relatedSlugs: ['kapitalertragsteuer-rechner', 'freistellungsauftrag-rechner', 'thesaurierend-vs-ausschuettend-rechner', 'depotgebuehren-rechner', 'dividendenrendite-rechner', 'zinseszinsrechner', 'sparrechner'],
  },
  {
    id: 'sparrechner',
    slug: 'sparrechner',
    name: 'Sparrechner',
    shortName: 'Sparrechner',
    category: 'finanzen',
    subcategory: 'Sparen & Vermögensaufbau',
    metaTitle: 'Sparrechner: Endkapital, Sparrate & Spardauer berechnen',
    metaDescription: 'Kostenloser Sparrechner: Endkapital, nötige Sparrate für Ihr Sparziel oder die Spardauer berechnen – mit Zinseszins, Sparplan-Tabelle und Sparquote.',
    h1: 'Sparrechner: Endkapital, Sparrate oder Spardauer berechnen',
    shortDescription: 'Berechnet, wie viel Sie mit einer Sparrate ansparen, wie viel Sie für ein Sparziel monatlich sparen müssen oder wie lange es bis zum Ziel dauert – optional mit Sparquote vom Nettoeinkommen.',
    searchKeywords: [
      'sparrechner',
      'sparplan rechner',
      'sparziel rechner',
      'sparzielrechner',
      'sparrate berechnen',
      'wie viel muss ich sparen',
      'spardauer berechnen',
      'spardauer rechner',
      'wie lange muss ich sparen',
      'sparquote berechnen',
      'sparrate rechner',
      '50 30 20 regel rechner',
      'endkapital berechnen',
    ],
    inputs: [
      {
        id: 'mode',
        label: 'Was möchten Sie berechnen?',
        type: 'select',
        defaultValue: 'endkapital',
        options: [
          { value: 'endkapital', label: 'Endkapital: Wie viel habe ich am Ende?' },
          { value: 'sparrate', label: 'Sparrate: Wie viel muss ich monatlich sparen?' },
          { value: 'dauer', label: 'Spardauer: Wie lange muss ich sparen?' },
        ],
      },
      { id: 'targetAmount', label: 'Sparziel', type: 'number', defaultValue: 25000, min: 1, step: 1000, unit: '€', dependsOn: { field: 'mode', value: ['sparrate', 'dauer'] } },
      { id: 'initialAmount', label: 'Startkapital', type: 'number', defaultValue: 2500, min: 0, step: 100, unit: '€', helpText: 'Bereits vorhandenes Guthaben (0 €, wenn Sie bei null anfangen).' },
      { id: 'monthlyContribution', label: 'Monatliche Sparrate', type: 'number', defaultValue: 200, min: 0, step: 25, unit: '€', dependsOn: { field: 'mode', value: ['endkapital', 'dauer'] } },
      { id: 'annualRate', label: 'Zinssatz p.a.', type: 'number', defaultValue: 3.5, min: 0, max: 100, step: 0.1, unit: '%', helpText: 'Beispielwert. Tragen Sie den Zins Ihres Spar- oder Tagesgeldkontos ein oder eine vorsichtige Renditeannahme.' },
      { id: 'years', label: 'Spardauer', type: 'number', defaultValue: 10, min: 1, max: 60, step: 1, unit: 'Jahre', dependsOn: { field: 'mode', value: ['endkapital', 'sparrate'] } },
      {
        id: 'depositTiming',
        label: 'Einzahlungszeitpunkt',
        type: 'select',
        defaultValue: 'end',
        options: [
          { value: 'end', label: 'Monatsende (nachschüssig)' },
          { value: 'start', label: 'Monatsanfang (vorschüssig)' },
        ],
      },
      { id: 'dynamicIncrease', label: 'Jährliche Erhöhung der Sparrate (optional)', type: 'number', defaultValue: 0, min: 0, max: 20, step: 0.5, unit: '%', helpText: 'z. B. 2 %, wenn Sie die Sparrate jedes Jahr mit Ihrem Gehalt erhöhen.', dependsOn: { field: 'mode', value: 'endkapital' } },
      { id: 'inflationRate', label: 'Angenommene Inflation (optional)', type: 'number', defaultValue: 0, min: 0, max: 15, step: 0.1, unit: '%', helpText: 'Zeigt zusätzlich die Kaufkraft des Endkapitals in heutigem Geld.', dependsOn: { field: 'mode', value: 'endkapital' } },
      { id: 'netIncome', label: 'Monatliches Nettoeinkommen (optional)', type: 'number', defaultValue: 0, min: 0, step: 100, unit: '€', helpText: 'Für die Sparquote: Anteil der Sparrate am Nettoeinkommen. 0 € = keine Auswertung.' },
    ],
    calculate: calculateSparplan,
    formula: 'Endkapital = S × (1 + i)^n + R × ((1 + i)^n − 1) ÷ i; Sparrate R = (Ziel − S × (1 + i)^n) × i ÷ ((1 + i)^n − 1)',
    formulaExplanation: 'S ist das Startkapital, R die monatliche Sparrate, n die Zahl der Monate und i der Monatszins (Jahreszins ÷ 12, monatliche Zinsgutschrift). Bei Einzahlung zum Monatsanfang wird jede Rate einen Monat länger verzinst (Faktor 1 + i). Für die Spardauer rechnet der Rechner Monat für Monat, bis das Guthaben das Sparziel erreicht. Sparquote = Sparrate ÷ Nettoeinkommen × 100. Alle Ergebnisse vor Steuern.',
    workedExample: {
      title: 'Beispiel: 2.500 € Startkapital und 200 € monatlich über 10 Jahre bei 3,5 %',
      description: 'Eingezahlt werden 2.500 € + 120 × 200 € = 26.500 €. Mit monatlicher Zinsgutschrift wächst das Guthaben auf 32.232,36 €; davon sind 5.732,36 € Zinsen.',
      inputs: { mode: 'endkapital', initialAmount: 2500, monthlyContribution: 200, annualRate: 3.5, years: 10, depositTiming: 'end' },
      resultSummary: '32.232,36 € Endkapital',
    },
    workedExamples: [
      {
        title: 'Endkapital: 200 € im Monat, 2.500 € Start, 3,5 %, 10 Jahre',
        description: 'Eigene Einzahlungen 26.500 €, Zinsen 5.732,36 €, Endkapital 32.232,36 €.',
        inputs: { mode: 'endkapital', initialAmount: 2500, monthlyContribution: 200, annualRate: 3.5, years: 10, depositTiming: 'end' },
        resultSummary: '32.232,36 €',
      },
      {
        title: 'Sparrate: 50.000 € in 10 Jahren mit 5.000 € Startkapital bei 4 %',
        description: 'Das Startkapital wächst allein auf 7.454,16 €. Für den Rest brauchen Sie 288,94 € im Monat. Sie zahlen 39.672,37 € selbst ein, 10.327,63 € kommen aus Zinsen. Bei 3.200 € Nettoeinkommen entspricht das einer Sparquote von 9 %. Mit 15 statt 10 Jahren sinkt die nötige Rate auf 166,19 €.',
        inputs: { mode: 'sparrate', targetAmount: 50000, initialAmount: 5000, annualRate: 4, years: 10, depositTiming: 'end', netIncome: 3200 },
        resultSummary: '288,94 € im Monat',
      },
      {
        title: 'Spardauer: 25.000 € Ziel mit 350 € im Monat, 2.000 € Start, 4 %',
        description: 'Nach 59 Monaten, also 4 Jahren und 11 Monaten, liegen 25.212,59 € auf dem Konto. Davon haben Sie 22.650 € eingezahlt; 2.562,59 € sind Zinsen.',
        inputs: { mode: 'dauer', targetAmount: 25000, monthlyContribution: 350, initialAmount: 2000, annualRate: 4, depositTiming: 'end' },
        resultSummary: '4 Jahre und 11 Monate (59 Monate)',
      },
    ],
    content: {
      intro: 'Der Sparrechner beantwortet drei Fragen: Wie viel Geld habe ich nach einer bestimmten Zeit? Wie viel muss ich im Monat sparen, um ein Ziel zu erreichen? Und wie lange dauert es mit meiner Sparrate bis zum Ziel? Wählen Sie oben aus, was Sie berechnen möchten. Der Rechner berücksichtigt Startkapital, monatliche Einzahlungen und Zinseszins mit monatlicher Zinsgutschrift. Tragen Sie Ihr Nettoeinkommen ein, sehen Sie zusätzlich Ihre Sparquote.',
      sections: [
        {
          title: 'Drei Rechenwege: Endkapital, Sparrate, Spardauer',
          content: '**Endkapital:** Sie kennen Sparrate, Zins und Dauer und wollen wissen, was am Ende herauskommt. 2.500 € Startkapital und 200 € im Monat ergeben bei 3,5 % nach 10 Jahren 32.232,36 €. Eingezahlt haben Sie 26.500 €, der Rest sind Zinsen. Optional erhöhen Sie die Sparrate jedes Jahr um einen festen Prozentsatz oder lassen sich die Kaufkraft nach Inflation anzeigen.\n\n**Sparrate:** Sie haben ein Ziel und einen Termin, etwa 50.000 € Eigenkapital in 10 Jahren. Mit 5.000 € Startkapital und 4 % Zins brauchen Sie 288,94 € im Monat. Reicht das Startkapital schon allein mit Zinsen, zeigt der Rechner 0 €.\n\n**Spardauer:** Sie wissen, wie viel Sie monatlich sparen können, und wollen den Zeitpunkt kennen. Mit 350 € im Monat, 2.000 € Startkapital und 4 % erreichen Sie 25.000 € nach 4 Jahren und 11 Monaten. Der Rechner zählt die Monate, bis das Guthaben das Ziel erreicht oder überschreitet.',
        },
        {
          title: 'Sparquote: Wie viel vom Einkommen sparen Sie?',
          content: 'Die Sparquote ist der Anteil Ihres Nettoeinkommens, den Sie zurücklegen: Sparrate ÷ Nettoeinkommen × 100. Wer 640 € von 3.200 € netto spart, hat eine Sparquote von 20 %. Die bekannte 50-30-20-Faustregel teilt das Nettoeinkommen in 50 % für Fixkosten, 30 % für persönliche Wünsche und 20 % für Sparen und Schuldenabbau. Sie ist eine grobe Orientierung, kein Muss.\n\nIm Rechner tragen Sie das Nettoeinkommen optional ein. Im Modus Sparrate sehen Sie dann direkt, welchen Anteil Ihres Einkommens ein Sparziel verlangt. 288,94 € von 3.200 € sind 9 %. Ist der Anteil zu hoch, verlängern Sie die Spardauer oder senken das Ziel. Zur Sparquote zählt auch der Tilgungsanteil einer Kreditrate, weil er Vermögen aufbaut; der Zinsanteil zählt nicht.',
        },
        {
          title: 'Annahmen und Grenzen der Berechnung',
          content: 'Der Rechner unterstellt einen festen Zins über die ganze Laufzeit und eine monatliche Zinsgutschrift (Monatszins = Jahreszins ÷ 12). Banken schreiben Zinsen je nach Produkt monatlich, quartalsweise oder jährlich gut; der Unterschied ist bei üblichen Zinssätzen klein. Für andere Zinsintervalle nutzen Sie den [Zinseszinsrechner](/rechner/zinseszinsrechner/), für ETF-Sparpläne mit Fondskosten den [ETF-Sparplan-Rechner](/rechner/etf-sparplan-rechner/).\n\nAlle Werte sind vor Steuern. Kapitalerträge über dem Sparer-Pauschbetrag von 1.000 € (2.000 € bei Zusammenveranlagung) unterliegen der Abgeltungsteuer. Wie viel davon abgeht, zeigt der [Kapitalertragsteuer-Rechner](/rechner/kapitalertragsteuer-rechner/). Bei Aktien und ETFs schwankt die Rendite; rechnen Sie dort lieber mit einer vorsichtigen Annahme und prüfen Sie das Ergebnis mit einem niedrigeren Zins.',
        },
        {
          title: 'Was Sie mit dem Ergebnis anfangen',
          content: 'Passt die nötige Sparrate nicht in Ihr Budget, haben Sie drei Stellschrauben: länger sparen, mehr Startkapital einsetzen oder einen höheren Zins erzielen, was meist mehr Risiko bedeutet. Für 50.000 € mit 5.000 € Start und 4 % sinkt die Rate von 288,94 € bei 10 Jahren auf 166,19 € bei 15 Jahren.\n\nRichten Sie die Sparrate als Dauerauftrag ein, der kurz nach dem Gehaltseingang ausgeführt wird. Bevor Sie langfristig anlegen, sollte ein Notgroschen von mehreren Monatsausgaben auf einem Tagesgeldkonto liegen. Was die Inflation vom Endkapital übrig lässt, zeigt der [Inflationsrechner](/rechner/inflationsrechner/).',
        },
      ],
    },
    faqs: [
      { question: 'Wie viel muss ich monatlich sparen, um 50.000 € zu haben?', answer: 'Das hängt von Startkapital, Zins und Zeit ab. Mit 5.000 € Startkapital und 4 % Zins brauchen Sie für 50.000 € in 10 Jahren 288,94 € im Monat, in 15 Jahren 166,19 €. Ohne Zinsen wären es in 10 Jahren 375 € im Monat.' },
      { question: 'Wie lange muss ich sparen, bis ich 25.000 € habe?', answer: 'Mit 350 € im Monat, 2.000 € Startkapital und 4 % Zins dauert es 59 Monate, also 4 Jahre und 11 Monate. Wählen Sie im Rechner „Spardauer“ und tragen Sie Ihre eigenen Werte ein.' },
      { question: 'Wie viel Prozent vom Gehalt sollte man sparen?', answer: 'Eine verbreitete Faustregel ist die 50-30-20-Regel: 20 % des Nettoeinkommens für Sparen und Schuldenabbau. Bei 3.200 € netto sind das 640 € im Monat. Wichtiger als die genaue Quote ist, dass Sie regelmäßig sparen und zuerst einen Notgroschen aufbauen.' },
      { question: 'Was bringt eine Sparrate von 100 € im Monat in 10 Jahren?', answer: 'Bei 3,5 % Zins und monatlicher Zinsgutschrift wachsen 120 Raten von je 100 € auf 14.343,25 €. Eingezahlt haben Sie 12.000 €, 2.343,25 € sind Zinsen. Bei 0 % Zins blieben es 12.000 €.' },
      { question: 'Sind Steuern im Ergebnis schon abgezogen?', answer: 'Nein, der Rechner zeigt Werte vor Steuern. Zinsen und andere Kapitalerträge bleiben bis zum Sparer-Pauschbetrag von 1.000 € im Jahr (2.000 € bei Zusammenveranlagung) steuerfrei; damit die Bank nichts einbehält, erteilen Sie einen Freistellungsauftrag. Darüber fällt Abgeltungsteuer an.' },
    ],
    relatedSlugs: ['zinseszinsrechner', 'etf-sparplan-rechner', 'tagesgeld-rechner', 'festgeld-rechner', 'inflationsrechner', 'kapitalertragsteuer-rechner', 'finanzielle-freiheit-rechner'],
    trustMeta: {
      methodology: 'Zinseszinsrechnung mit monatlicher Zinsgutschrift; Sparrate per Rentenendwertformel, Spardauer per Monatssimulation.',
      assumptions: [
        'Fester Zinssatz über die gesamte Laufzeit',
        'Monatliche Einzahlung und monatliche Zinsgutschrift (Monatszins = Jahreszins ÷ 12)',
        'Werte vor Steuern, ohne Kontoführungs- oder Depotkosten',
      ],
      limitations: [
        'Schwankende Renditen bei Aktien oder ETFs bildet der Rechner nicht ab.',
        'Abgeltungsteuer und Sparer-Pauschbetrag sind nicht eingerechnet.',
      ],
      lastReviewed: '2026-11-05',
    },
  },
  {
    id: 'sparzielrechner',
    slug: 'sparzielrechner',
    name: 'Sparzielrechner (Benötigte Sparrate)',
    shortName: 'Sparziel berechnen',
    category: 'finanzen',
    subcategory: 'Sparen & Vermögensaufbau',
    metaTitle: 'Sparzielrechner – Monatliche Sparrate für Ihr Ziel berechnen',
    metaDescription: 'Ermitteln Sie die exakte monatliche Sparrate, um Ihr Wunschkapital termingerecht mit Verzinsung und Zinseszins aufzubauen.',
    h1: 'Sparzielrechner – Sparrate für Wunschkapital ermitteln',
    shortDescription: 'Ermittelt die exakte monatliche Sparrate für Ihr persönliches finanzielles Sparziel unter Einbezug von Zins und Zinseszins.',
    searchKeywords: ['sparzielrechner', 'wie viel muss ich sparen', 'sparrate berechnen für sparziel', 'sparziel rechner'],
    inputs: [
      { id: 'targetAmount', label: 'Wunsch-Sparziel', type: 'number', defaultValue: 50000, min: 0, step: 1000, unit: '€' },
      { id: 'initialAmount', label: 'Bereits vorhandenes Startkapital', type: 'number', defaultValue: 5000, min: 0, step: 500, unit: '€', helpText: 'Bereits vorhandenes Guthaben (0 € wenn noch kein Kapital angespart ist).' },
      { id: 'annualRate', label: 'Angenommener Zinssatz p.a.', type: 'number', defaultValue: 4.0, min: 0, step: 0.1, unit: '%' },
      { id: 'years', label: 'Geplante Jahre bis zum Ziel', type: 'number', defaultValue: 10, min: 1, max: 60, step: 1, unit: 'Jahre' },
    ],
    calculate: calculateSavingsTarget,
    formula: 'Monatliche Rate = (Ziel - FV(Start)) × (r / ((1+r)^m - 1))',
    formulaExplanation: 'Die finanzmathematische Rentenbarwertformel aufgelöst nach der monatlichen Annuität.',
    workedExample: {
      title: 'Beispiel: Ziel 50.000 € in 10 Jahren bei 4 % Zinsen',
      description: 'Mit 5.000 € Startkapital genügt eine monatliche Sparrate von ca. 288 €.',
      inputs: { targetAmount: 50000, initialAmount: 5000, annualRate: 4.0, years: 10 },
      resultSummary: 'ca. 288 € monatlich',
    },
    content: {
      intro: 'Dieser Rechner ermittelt die exakte monatliche Sparrate, die Sie bei gegebener Anlagedauer und Rendite investieren müssen, um ein fest definiertes Vermögensziel zu erreichen.',
      details: 'Die Berechnung basiert auf der finanzmathematischen Rentenbarwert- bzw. Rentenendwertrechnung. Wer beispielsweise in 10 Jahren 50.000 € Eigenkapital aufbauen möchte, benötigt bei 5 % Rendite eine Monatsrate von rund 322 €.',
    },
    faqs: [
      { question: 'Wie beeinflusst die Anlagedauer die nötige Monatsrate?', answer: 'Eine Verdopplung der Ansparzeit senkt die nötige Sparrate meist um mehr als die Hälfte, da der Zinseszins über längere Zeiträume einen immer größeren Teil des Kapitals selbst erwirtschaftet.' },
      { question: 'Was passiert, wenn die tatsächliche Rendite niedriger ausfällt?', answer: 'Bleibt die Rendite unter den Erwartungen, muss entweder die monatliche Sparrate nachjustiert oder die Laufzeit um einige Monate verlängert werden.' },
    ],
    relatedSlugs: ['sparrechner', 'zinseszinsrechner', 'sparrate-rechner', 'etf-sparplan-rechner', 'renditerechner'],
  },
  {
    id: 'inflationsrechner',
    slug: 'inflationsrechner',
    name: 'Inflationsrechner & Kaufkraftverlust',
    shortName: 'Inflationsrechner',
    category: 'finanzen',
    subcategory: 'Inflation & Rendite',
    metaTitle: 'Inflationsrechner – Kaufkraftverlust & Teuerung berechnen',
    metaDescription: 'Berechnen Sie den Kaufkraftverlust Ihres Geldes durch Inflation über beliebige Zeiträume anhand der Verbraucherpreisindizes.',
    h1: 'Inflationsrechner – Historische & zukünftige Geldentwertung',
    shortDescription: 'Berechnet den realen Kaufkraftverlust Ihres Geldes über vergangene und zukünftige Jahre anhand realistischer Inflationsraten.',
    searchKeywords: ['inflationsrechner', 'kaufkraftverlust rechner', 'geldentwertung berechnen', 'inflation berechnen zukunft'],
    inputs: [
      { id: 'amount', label: 'Heutiger Geldbetrag', type: 'number', defaultValue: 10000, min: 0, step: 500, unit: '€' },
      { id: 'inflationRate', label: 'Jährliche Inflationsrate', type: 'number', defaultValue: 2.5, min: 0, max: 25, step: 0.1, unit: '%' },
      { id: 'years', label: 'Zeitraum in Jahren', type: 'number', defaultValue: 15, min: 1, max: 60, step: 1, unit: 'Jahre' },
    ],
    calculate: calculateInflation,
    formula: 'Reale Kaufkraft = Betrag / (1 + Inflationsrate)^Jahre',
    formulaExplanation: 'Die Kaufkraft schrumpft geometrisch mit der Inflationsrate.',
    workedExample: {
      title: 'Beispiel: 10.000 € bei 2,5 % Inflation über 15 Jahre',
      description: 'Reale Kaufkraft sinkt auf 6.905 € (Kaufkraftverlust: ca. 31 %).',
      inputs: { amount: 10000, inflationRate: 2.5, years: 15 },
      resultSummary: '6.905 €',
    },
    content: {
      intro: 'Die Inflation misst die prozentuale Teuerung von Waren und Dienstleistungen anhand des Verbraucherpreisindex (VPI) des Statistischen Bundesamtes.',
      details: 'Formel für künftige Preise: Endpreis = Startpreis · (1 + Inflation/100)^Jahre. Bei einer durchschnittlichen Inflation von 2,5 % pro Jahr verdoppeln sich die Lebenshaltungskosten in gut 28 Jahren (ln 2 ÷ ln 1,025 ≈ 28,1).',
    },
    faqs: [
      { question: 'Was ist der Unterschied zwischen gefühlter und statistischer Inflation?', answer: 'Der offizielle VPI basiert auf einem repräsentativen Warenkorb. Produkte des täglichen Bedarfs (Lebensmittel, Energie), die häufig gekauft werden, prägen die gefühlte Inflation stärker als langlebige Güter.' },
      { question: 'Wie schützt man sein Erspartes vor Inflation?', answer: 'Sachwerte wie Aktien, ETFs und Immobilien bieten langfristig historisch den besten Schutz, da Unternehmensgewinne und Mieten tendenziell mit den Preisen steigen.' },
    ],
    relatedSlugs: ['zinseszinsrechner', 'sparrechner', 'renditerechner', 'sparzielrechner', 'gold-rendite-rechner', 'etf-sparplan-rechner', 'realzins-rechner', 'thesaurierend-vs-ausschuettend-rechner'],
  },
  {
    id: 'renditerechner',
    slug: 'renditerechner',
    name: 'Renditerechner & CAGR (Jährliche Rendite)',
    shortName: 'Renditerechner',
    category: 'finanzen',
    subcategory: 'Inflation & Rendite',
    metaTitle: 'Renditerechner – Gesamtrendite & Rendite (CAGR)',
    metaDescription: 'Berechnen Sie den Gewinn und die jährliche Durchschnittsrendite (CAGR) von Aktien, ETFs, Immobilien oder Wertpapieren.',
    h1: 'Renditerechner – Exakte Rendite online berechnen',
    shortDescription: 'Berechnet absolute Gewinne, Gesamtrenditen in Prozent und die jährliche Wachstumsrate (CAGR).',
    searchKeywords: ['renditerechner', 'cagr rechner', 'aktien rendite berechnen', 'jährliche rendite berechnen'],
    inputs: [
      { id: 'initialInvestment', label: 'Eingesetztes Kapital (Kaufpreis)', type: 'number', defaultValue: 10000, min: 0.01, step: 500, unit: '€' },
      { id: 'finalValue', label: 'Endwert (Verkaufswert inkl. Ausschüttungen)', type: 'number', defaultValue: 16500, min: 0, step: 500, unit: '€' },
      { id: 'years', label: 'Haltedauer in Jahren', type: 'number', defaultValue: 5, min: 0.1, max: 60, unit: 'Jahre', step: 0.5 },
    ],
    calculate: calculateReturn,
    formula: 'CAGR = (Endwert / Anfangswert)^(1 / Jahre) - 1',
    formulaExplanation: 'Die Compound Annual Growth Rate gibt das gleichmäßige jährliche geometrische Wachstum an.',
    workedExample: {
      title: 'Beispiel: Aus 10.000 € werden in 5 Jahren 16.500 €',
      description: 'Gewinn: 6.500 € (+65 %). Jährliche Rendite (CAGR): 10,53 % p.a.',
      inputs: { initialInvestment: 10000, finalValue: 16500, years: 5 },
      resultSummary: '10,53 % pro Jahr',
    },
    content: {
      intro: 'Die Gesamtrendite (Total Return) beziffert den prozentualen Anlageerfolg über die gesamte Haltedauer unter Einbeziehung von Kursgewinnen, Dividenden, Zinsen und Kosten.',
      details: 'Man unterscheidet zwischen der einfachen Gesamtrendite und der jährlichen geometrischen Rendite (CAGR = Compound Annual Growth Rate): CAGR = (Endwert / Anfangswert)^(1 / Jahre) - 1.',
    },
    faqs: [
      { question: 'Warum ist die durchschnittliche arithmetische Rendite irreführend?', answer: 'Macht ein Portfolio im ersten Jahr +100 % und im zweiten Jahr -50 %, ist der arithmetische Durchschnitt +25 %, das Kapital liegt jedoch wieder exakt beim Ausgangswert (tatsächliche CAGR = 0 %).' },
      { question: 'Was ist der Unterschied zwischen Brutto- und Nettorendite?', answer: 'Die Bruttorendite ignoriert Steuern und Handelskosten; erst die Nettorendite nach Abzug von Abgeltungsteuer, Solidaritätszuschlag und Depotgebühren zeigt den echten Zuwachs.' },
    ],
    relatedSlugs: ['zinseszinsrechner', 'etf-sparplan-rechner', 'sparzielrechner', 'inflationsrechner', 'immobilienrendite-rechner', 'depotgebuehren-rechner', 'gold-rendite-rechner'],
  },
  {
    id: 'notgroschen-rechner',
    slug: 'notgroschen-rechner',
    name: 'Notgroschen-Rechner (Finanzpolster)',
    shortName: 'Notgroschen',
    category: 'finanzen',
    subcategory: 'Sparen & Vermögensaufbau',
    metaTitle: 'Notgroschen Rechner – Finanzpolster nach Monatsausgaben',
    metaDescription: 'Berechnen Sie Ihre ideale Notgroschen-Höhe nach der bewährten Faustformel von 3 bis 6 Monatsausgaben für finanzielle Sicherheit.',
    h1: 'Notgroschen Rechner – Die 3-Monats-Faustformel berechnen',
    shortDescription: 'Ermittelt die empfohlene Höhe Ihrer eisernen Reserve basierend auf Ihren monatlichen Fixkosten und Lebenshaltungsausgaben.',
    searchKeywords: ['notgroschen rechner', 'wie viel notgroschen', 'liquiditätspuffer tagesgeld', 'notfallreserve berechnen'],
    inputs: [
      { id: 'rent', label: 'Warmmiete / Kreditrate', type: 'number', defaultValue: 900, min: 0, step: 50, unit: '€', helpText: 'Monatliche Wohnkosten (0 € bei schuldenfreiem Wohneigentum).' },
      { id: 'livingExpenses', label: 'Lebensmittel & Haushalt', type: 'number', defaultValue: 450, min: 0, step: 25, unit: '€' },
      { id: 'insurance', label: 'Versicherungen & Mobilität', type: 'number', defaultValue: 200, min: 0, step: 25, unit: '€' },
      { id: 'other', label: 'Sonstige unvermeidbare Fixkosten', type: 'number', defaultValue: 150, min: 0, step: 25, unit: '€' },
      {
        id: 'bufferMonths',
        label: 'Sicherheitspuffer',
        type: 'select',
        defaultValue: '3',
        options: [
          { value: '3', label: '3 Monate (Standard für Angestellte mit sicherem Job)' },
          { value: '6', label: '6 Monate (Empfohlen für Familien & Selbstständige)' },
        ],
      },
    ],
    calculate: calculateEmergencyFund,
    formula: 'Notgroschen = Monatliche Grundausgaben × Puffer-Monate (3–6)',
    formulaExplanation: 'Multiplikation aller lebensnotwendigen monatlichen Fix- und Mindestkosten mit der gewünschten Pufferdauer.',
    workedExample: {
      title: 'Beispiel: 1.700 € monatliche Fixkosten für 3 Monate',
      description: '1.700 € × 3 = 5.100 € Notgroschen auf dem Tagesgeldkonto.',
      inputs: { rent: 900, livingExpenses: 450, insurance: 200, other: 150, bufferMonths: '3' },
      resultSummary: '5.100,00 €',
    },
    content: {
      intro: 'Ein solider Notgroschen schützt Sie vor teuren Dispokrediten oder dem vorzeitigen Notverkauf von Wertpapieren bei unvorhergesehenen Ausgaben.',
      details: 'Verbraucherzentralen empfehlen eine liquide Rücklage von 3 bis 6 monatlichen Netto-Lebenshaltungskosten (Fixkosten plus Mindest-Lebensbedarf), sicher geparkt auf einem täglich verfügbaren Tagesgeldkonto.',
    },
    faqs: [
      { question: 'Gehören Notgroschen-Gelder in ETFs oder Aktien?', answer: 'Nein, der Notgroschen muss zu 100 % vor Kursschwankungen geschützt und innerhalb von 1–2 Werktagen uneingeschränkt verfügbar sein (Tagesgeld).' },
      { question: 'Wann reichen 3 Monatsausgaben, wann braucht man 6?', answer: 'Angestellte mit Kündigungsschutz und gesichertem Einkommen genügen oft 3 Monatsausgaben; Selbstständige, Freiberufler oder Familien mit Eigenheim und älteren Autos sollten 6 Monatsausgaben vorhalten.' },
    ],
    relatedSlugs: ['sparrechner', 'sparzielrechner', 'zinseszinsrechner', 'notgroschen-rechner'],
  },
];
