import { describe, it, expect } from 'vitest';
import { parseNumberList } from '@/lib/calculators/parseNumberList';

describe('parseNumberList (German number input)', () => {
  it('reads decimal commas and separators', () => {
    expect(parseNumberList('1,5; 2,3')).toEqual([1.5, 2.3]);
    expect(parseNumberList('12, 25')).toEqual([12, 25]);
    expect(parseNumberList('10,20,30')).toEqual([10, 20, 30]);
    expect(parseNumberList('1.234,5')).toEqual([1234.5]);
  });

  it('reads dots in groups of three as thousands separators', () => {
    expect(parseNumberList('2.400; 2.600; 2.500')).toEqual([2400, 2600, 2500]);
    expect(parseNumberList('1.000.000')).toEqual([1000000]);
    expect(parseNumberList('-1.250')).toEqual([-1250]);
  });

  it('keeps other dots as decimal points', () => {
    expect(parseNumberList('1.5 2.75')).toEqual([1.5, 2.75]);
    expect(parseNumberList('0.125')).toEqual([0.125]);
  });
});
