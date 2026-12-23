import { expect, it } from 'vitest';

import { cleanAmount, finished, formatAmount, isNegative } from './money';

it.each([
  ['0.00', '0'],
  ['-0.00', '0'],
  ['999.00', '999'],
  ['1250.00', '1,250'],
  ['1500000.50', '1,500,000.50'],
  ['-12000.00', '-12,000'],
  ['12345678901234567.89', '12,345,678,901,234,567.89'],
])('shows %s as %s', (value, shown) => expect(formatAmount(value)).toBe(shown));

it('knows a debt from a zero', () => {
  expect(isNegative('-0.01')).toBe(true);
  expect(isNegative('-0.00')).toBe(false);
});

it.each([
  ['١٢٥٠٫٥', '1250.5'],
  ['1,250.756', '1250.75'],
  ['.5', '0.5'],
  ['007', '7'],
  ['12a3', '123'],
  ['1.2.3', '1.23'],
  ['-50', '50'],
  ['', ''],
])('cleans %s to %s while typing', (typed, clean) => expect(cleanAmount(typed)).toBe(clean));

it('keeps a minus sign only where a balance may be negative', () => {
  expect(cleanAmount('-50', 2, true)).toBe('-50');
  expect(finished('12.')).toBe('12');
});

it('writes piastres with two digits', () => expect(formatAmount('75.5')).toBe('75.50'));
