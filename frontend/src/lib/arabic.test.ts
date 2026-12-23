import { expect, it } from 'vitest';

import { latinDigits, searchKey } from './arabic';

it.each([
  ['قَهْوَة', 'قهوه'],
  ['أحمد', 'احمد'],
  ['مصطفى', 'مصطفي'],
  ['إيجار  الشقة', 'ايجار الشقه'],
  ['١٢٣', '123'],
])('reads %s as %s', (a, b) => expect(searchKey(a)).toBe(searchKey(b)));

it('accepts digits of either script', () => {
  expect(latinDigits('١٬٢٥٠٫٥')).toBe('1250.5');
  expect(latinDigits('۱۲')).toBe('12');
});
