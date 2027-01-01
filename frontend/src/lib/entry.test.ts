import { expect, it } from 'vitest';

import { splitEntry } from './entry';

it.each([
  ['بن 120', 'بن', '120'],
  ['بن ١٢٠', 'بن', '120'],
  ['7 أب 25', '7 أب', '25'],
  ['  لبن وجبنة   ٣٥٫٥ ', 'لبن وجبنة', '35.5'],
  ['إيجار 1,250', 'إيجار', '1250'],
  ['إيجار ١٬٢٥٠', 'إيجار', '1250'],
])('splits "%s"', (text, description, amount) =>
  expect(splitEntry(text)).toEqual({ description, amount }),
);

it.each(['بن', '120', 'بن 0', 'بن120', 'بن 1.2.3', 'بن 1.255', '5 بيض', ''])(
  'finds no amount in "%s"',
  (text) => expect(splitEntry(text)).toBeNull(),
);
