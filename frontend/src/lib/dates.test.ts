import { expect, it } from 'vitest';

import { addDays, dayName, fullDate, today } from './dates';

it('steps over month ends', () => {
  expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
});

it('names today and yesterday, and writes other days with Western digits', () => {
  expect(dayName(today())).toBe('النهارده');
  expect(dayName(addDays(today(), -1))).toBe('امبارح');
  expect(dayName('2020-01-05')).toMatch(/5 يناير 2020/);
});

it('writes a full date even for today and yesterday', () => {
  for (const date of [today(), addDays(today(), -1)])
    expect(fullDate(date)).toContain(String(Number(date.slice(8))));
});
