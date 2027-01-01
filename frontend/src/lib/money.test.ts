import { expect, it } from 'vitest';

import {
  add,
  cleanAmount,
  finished,
  formatAmount,
  isNegative,
  negated,
  subtract,
  sum,
} from './money';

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

it('drops a trailing dot', () => expect(finished('12.')).toBe('12'));

it('writes piastres with two digits', () => expect(formatAmount('75.5')).toBe('75.50'));

it.each([
  ['100.00', '99.95', '0.05'],
  ['5.00', '1200.50', '-1195.50'],
  ['-3.10', '-3.10', '0.00'],
  ['2', '-1.5', '3.50'],
])('takes %s minus %s as %s', (a, b, left) => expect(subtract(a, b)).toBe(left));

it('adds exactly, whatever the signs', () => {
  expect(add('0.10', '0.20')).toBe('0.30');
  expect(add('5970.75', '1190.00')).toBe('7160.75');
  expect(add('100.00', '-250.50')).toBe('-150.50');
  expect(add('-1.00', '-0.05')).toBe('-1.05');
  expect(add('5.00', '0.00')).toBe('5.00');
});

it('sums and turns around', () => {
  expect(sum(['0.10', '-5', '100.05'])).toBe('95.15');
  expect(sum([])).toBe('0.00');
  expect(negated('-12.50')).toBe('12.50');
  expect(negated('0.00')).toBe('0.00');
});
