import { TaxYearConfig } from './types';
import { TAX_CONFIG_2025 } from './2025';
import { TAX_CONFIG_2026 } from './2026';
import { TAX_CONFIG_2027 } from './2027';
import { todayInGermany } from '@/data/regulated/minijob';

export * from './types';
export { TAX_CONFIG_2025 } from './2025';
export { TAX_CONFIG_2026 } from './2026';
export { TAX_CONFIG_2027 } from './2027';

export const SUPPORTED_TAX_YEARS = [2027, 2026, 2025] as const;
export type SupportedTaxYear = (typeof SUPPORTED_TAX_YEARS)[number];

/**
 * The tax year a calculator preselects: the calendar year in Germany, within the supported years.
 * Calculator pages regenerate daily, so the default switches to 2027 on 1 January 2027 by itself.
 */
export function currentTaxYear(day: string = todayInGermany()): string {
  const year = parseInt(day.slice(0, 4), 10);
  const supported = SUPPORTED_TAX_YEARS as readonly number[];
  return String(Math.min(Math.max(year, Math.min(...supported)), Math.max(...supported)));
}

export function getTaxConfig(year?: number | string): TaxYearConfig {
  const parsedYear = typeof year === 'string' ? parseInt(year, 10) : year;
  if (parsedYear === 2025) {
    return TAX_CONFIG_2025;
  }
  if (parsedYear === 2027) {
    return TAX_CONFIG_2027;
  }
  // Ohne Jahresangabe: aktuelles Steuerjahr
  return parsedYear === undefined || Number.isNaN(parsedYear)
    ? currentTaxYear() === '2027'
      ? TAX_CONFIG_2027
      : TAX_CONFIG_2026
    : TAX_CONFIG_2026;
}
