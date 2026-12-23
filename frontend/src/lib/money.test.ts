import { expect, it } from 'vitest';

import { formatAmount, isNegative } from './money';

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
