import { TaxYearConfig } from './types';
import { LEGAL_VALUES_2027 } from '@/legal/de/2027';

/**
 * Steuerliche und sozialversicherungsrechtliche Rechengrößen für Deutschland 2027 (Stand 9.12.2026: Steuertarif nach geltendem Recht = 2026, SV-Werte 2027).
 * Gespeist aus dem zentralen Rechtswerte-Modul src/legal/de/.
 */
export const TAX_CONFIG_2027: TaxYearConfig = {
  year: 2027,
  effectiveFrom: LEGAL_VALUES_2027.grundfreibetrag.validFrom,
  source: 'Bundesfinanzministerium (BMF) / Bundesministerium für Arbeit und Soziales (BMAS)',
  sourceUrl: 'https://www.bundesfinanzministerium.de',
  lastVerified: LEGAL_VALUES_2027.grundfreibetrag.checkedAt,

  // Einkommensteuertarif 2026 (§ 32a Abs. 1 EStG)
  grundfreibetrag: LEGAL_VALUES_2027.grundfreibetrag.value,
  zone2Limit: LEGAL_VALUES_2027.zone2Limit.value,
  zone3Limit: LEGAL_VALUES_2027.zone3Limit.value,
  zone4Limit: LEGAL_VALUES_2027.zone4Limit.value,
  zone5Limit: LEGAL_VALUES_2027.zone5Limit.value,

  // Formel-Parameter (§ 32a Abs. 1 EStG 2026)
  zone2Coeff: LEGAL_VALUES_2027.zone2Coeff.value,
  zone2Base: LEGAL_VALUES_2027.zone2Base.value,
  zone3Coeff: LEGAL_VALUES_2027.zone3Coeff.value,
  zone3Base: LEGAL_VALUES_2027.zone3Base.value,
  zone3Offset: LEGAL_VALUES_2027.zone3Offset.value,
  zone4Rate: LEGAL_VALUES_2027.zone4Rate.value,
  zone4Offset: LEGAL_VALUES_2027.zone4Offset.value,
  zone5Rate: LEGAL_VALUES_2027.zone5Rate.value,
  zone5Offset: LEGAL_VALUES_2027.zone5Offset.value,

  // Solidaritätszuschlag 2026
  solzFreigrenzeSingle: LEGAL_VALUES_2027.solzFreigrenzeSingle.value,
  solzFreigrenzeMarried: LEGAL_VALUES_2027.solzFreigrenzeMarried.value,
  solzRate: LEGAL_VALUES_2027.solzRate.value,
  solzMilderungRate: LEGAL_VALUES_2027.solzMilderungRate.value,

  // Freibeträge & Kindergeld 2026
  kinderfreibetragGesamt: LEGAL_VALUES_2027.kinderfreibetragGesamt.value,
  kindergeldMonat: LEGAL_VALUES_2027.kindergeldMonat.value,

  // Sozialversicherung Beitragsbemessungsgrenzen 2026
  bbgRentenversicherungMonat: LEGAL_VALUES_2027.bbgRentenversicherungMonat.value,
  bbgRentenversicherungJahr: LEGAL_VALUES_2027.bbgRentenversicherungJahr.value,
  bbgKrankenversicherungMonat: LEGAL_VALUES_2027.bbgKrankenversicherungMonat.value,
  bbgKrankenversicherungJahr: LEGAL_VALUES_2027.bbgKrankenversicherungJahr.value,
  bbgPflegeversicherungMonat: LEGAL_VALUES_2027.bbgPflegeversicherungMonat?.value ?? LEGAL_VALUES_2027.bbgKrankenversicherungMonat.value,
  bbgPflegeversicherungJahr: LEGAL_VALUES_2027.bbgPflegeversicherungJahr?.value ?? LEGAL_VALUES_2027.bbgKrankenversicherungJahr.value,
  jaegKrankenversicherungMonat: LEGAL_VALUES_2027.jaegKrankenversicherungMonat.value,
  jaegKrankenversicherungJahr: LEGAL_VALUES_2027.jaegKrankenversicherungJahr.value,

  // Sozialversicherung Beitragssätze 2026
  beitragssatzRentenversicherung: LEGAL_VALUES_2027.beitragssatzRentenversicherung.value,
  beitragssatzArbeitslosenversicherung: LEGAL_VALUES_2027.beitragssatzArbeitslosenversicherung.value,
  beitragssatzKrankenversicherungAllgemein: LEGAL_VALUES_2027.beitragssatzKrankenversicherungAllgemein.value,
  zusatzbeitragKrankenversicherungDurchschnitt: LEGAL_VALUES_2027.zusatzbeitragKrankenversicherungDurchschnitt.value,
  beitragssatzPflegeversicherung: LEGAL_VALUES_2027.beitragssatzPflegeversicherung.value,
  pflegeZuschlagKinderlos: LEGAL_VALUES_2027.pflegeZuschlagKinderlos.value,
  pflegeAbschlagKind: LEGAL_VALUES_2027.pflegeAbschlagKind.value,

  pflegeSachsenAnteilAN: LEGAL_VALUES_2027.pflegeSachsenAnteilAN.value,
  pflegeSachsenAnteilAG: LEGAL_VALUES_2027.pflegeSachsenAnteilAG.value,

  // Minijob & Midijob 2026
  minijobGrenze: LEGAL_VALUES_2027.minijobGrenze.value,
  midijobObergrenze: LEGAL_VALUES_2027.midijobObergrenze.value,
  midijobFaktorF: LEGAL_VALUES_2027.midijobFaktorF.value,

  // Arbeitgeber-Umlagen
  umlageU1: LEGAL_VALUES_2027.umlageU1.value,
  umlageU2: LEGAL_VALUES_2027.umlageU2.value,
  umlageU3Insolvenzgeld: LEGAL_VALUES_2027.umlageU3Insolvenzgeld.value,
  berufsgenossenschaftDurchschnitt: LEGAL_VALUES_2027.berufsgenossenschaftDurchschnitt.value,

  // Gewerbliche Minijobs 2026
  minijobPauschaleKv: LEGAL_VALUES_2027.minijobPauschaleKv.value,
  minijobPauschaleRv: LEGAL_VALUES_2027.minijobPauschaleRv.value,
  minijobPauschsteuer: LEGAL_VALUES_2027.minijobPauschsteuer.value,
  minijobRvEigenanteil: LEGAL_VALUES_2027.minijobRvEigenanteil.value,
  minijobUmlageU1: LEGAL_VALUES_2027.minijobUmlageU1.value,
  minijobUmlageU2: LEGAL_VALUES_2027.minijobUmlageU2.value,
  minijobInsolvenzgeldumlage: LEGAL_VALUES_2027.minijobInsolvenzgeldumlage.value,
};
