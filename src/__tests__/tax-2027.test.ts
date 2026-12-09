import { describe, it, expect } from 'vitest';
import { getTaxConfig, currentTaxYear, TAX_CONFIG_2026, TAX_CONFIG_2027 } from '@/data/regulated/tax';
import { LEGAL_VALUES_2027 } from '@/legal/de';
import {
  calculateBruttoNetto,
  calculateMinijob,
  calculateSozialabgaben,
  computeUebergangsbereich,
} from '@/lib/calculators/steuernGehalt';

const sec = (r: { secondary?: { id?: string; value: unknown }[] }, id: string) => Number(r.secondary?.find((s) => s.id === id)?.value);

describe('Tax year 2027 (status 9 Dec 2026)', () => {
  it('uses the SV-Rechengrößenverordnung 2027 ceilings (BR-Drs. 576/26)', () => {
    expect(TAX_CONFIG_2027.bbgRentenversicherungMonat).toBe(8850);
    expect(TAX_CONFIG_2027.bbgRentenversicherungJahr).toBe(106200);
    expect(TAX_CONFIG_2027.bbgKrankenversicherungMonat).toBe(6375);
    expect(TAX_CONFIG_2027.bbgKrankenversicherungJahr).toBe(76500);
    expect(TAX_CONFIG_2027.jaegKrankenversicherungJahr).toBe(84150);
    // Care insurance keeps its own ceiling under current law (§ 55 Abs. 2 SGB XI -> § 6 Abs. 7 SGB V)
    expect(TAX_CONFIG_2027.bbgPflegeversicherungMonat).toBe(6075);
    expect(TAX_CONFIG_2027.bbgPflegeversicherungJahr).toBe(72900);
    // Before 2027 both ceilings are the same
    expect(TAX_CONFIG_2026.bbgPflegeversicherungMonat).toBe(TAX_CONFIG_2026.bbgKrankenversicherungMonat);
  });

  it('keeps the 2026 income tax tariff until the reform is passed', () => {
    for (const k of ['grundfreibetrag', 'zone2Coeff', 'zone3Coeff', 'zone3Offset', 'zone4Offset', 'zone5Offset', 'kindergeldMonat'] as const) {
      expect(TAX_CONFIG_2027[k], k).toBe(TAX_CONFIG_2026[k]);
    }
    expect(LEGAL_VALUES_2027.grundfreibetrag.description).toContain('noch nicht beschlossen');
  });

  it('Minijob 2027: limit 633 €, employer health flat rate 17.5 % (§ 249b SGB V new)', () => {
    expect(TAX_CONFIG_2027.minijobGrenze).toBe(633);
    expect(TAX_CONFIG_2027.minijobPauschaleKv).toBeCloseTo(0.175, 10);
    const r = calculateMinijob({ earnings: 633, taxYear: '2027', rvOptOut: 'no' });
    expect(sec(r, 'limit')).toBe(633);
    expect(sec(r, 'rvContribution')).toBeCloseTo(22.79, 2);
    // 17.5 + 15 + 2 + U1 0.8 + U2 0.22 + Insolvenzgeld 0.15 = 35.67 %
    expect(sec(r, 'agLumpSum')).toBeCloseTo(633 * 0.3567, 2);
  });

  it('Midijob 2027 reproduces the published reduced formulas (F = 32.5 / 42.3)', () => {
    expect(TAX_CONFIG_2027.midijobFaktorF).toBeCloseTo(32.5 / 42.3, 4);
    const ae = 1500;
    const ub = computeUebergangsbereich(ae, TAX_CONFIG_2027);
    expect(ub.beGesamt).toBeCloseTo(1.10729049 * ae - 214.580980249, 1);
    expect(ub.beArbeitnehmer).toBeCloseTo(1.463057791 * ae - 926.115581565, 4);
  });

  it('caps care insurance at its own ceiling in 2027', () => {
    const base = { monthlyGross: 7000, taxClass: '1', numChildren: 0, age: 30, state: 'nrw', kvZusatz: 2.9 };
    const r27 = calculateSozialabgaben({ ...base, taxYear: '2027' });
    const r26 = calculateSozialabgaben({ ...base, taxYear: '2026' });
    // PV employee share 1.8 % + 0.6 % childless on 6,075 € (2027) vs 5,812.50 € (2026)
    expect(sec(r27, 'anPv')).toBeCloseTo(6075 * 0.024, 2);
    expect(sec(r26, 'anPv')).toBeCloseTo(5812.5 * 0.024, 2);
  });

  it('net pay above the old ceiling falls slightly in 2027 because of the higher KV ceiling', () => {
    const inp = { grossSalary: 6000, period: 'month', taxClass: '1', churchTax: 'no', age: 30, numChildren: 0, state: 'nrw', kvZusatz: 2.9 };
    const n26 = Number(calculateBruttoNetto({ ...inp, taxYear: '2026' }).primary.value);
    const n27 = Number(calculateBruttoNetto({ ...inp, taxYear: '2027' }).primary.value);
    expect(n27).toBeLessThan(n26);
    expect(n26 - n27).toBeLessThan(30);
  });

  it('preselects the calendar year: 2026 in December, 2027 from 1 January', () => {
    expect(currentTaxYear('2026-12-31')).toBe('2026');
    expect(currentTaxYear('2027-01-01')).toBe('2027');
    expect(currentTaxYear('2031-05-01')).toBe('2027');
    expect(getTaxConfig('2027')).toBe(TAX_CONFIG_2027);
  });
});
