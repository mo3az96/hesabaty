import { expect, it } from 'vitest';

import { ownedWithLines, totals, wealth, withLines } from './notebook';
import type { Holding, Line, Notebook, Owned } from './types';

let made = 0;
const line = (amount: string, more: Partial<Line> = {}): Line => ({
  uuid: `line-${++made}`,
  version: 1,
  ledger: 'me',
  date: '2027-02-10',
  description: 'بن',
  amount,
  is_drawer: false,
  person_id: null,
  ...more,
});
const book: Notebook = {
  month: '2027-02',
  first_month: '2027-01',
  balances: { me: '100.00', house: '50.00' },
  carried: { me: '100.00', house: '50.00' },
  lines: [],
  people: [],
  descriptions: { me: [], house: [] },
};

it('counts the drawer as neither income nor spending', () => {
  const lines = [
    line('9000.00'),
    line('-120.50', { person_id: 1 }),
    line('-30.00', { person_id: 1 }),
    line('-5000.00', { is_drawer: true }),
    line('200.00', { is_drawer: true }),
  ];
  expect(totals(lines)).toEqual({
    income: '9000.00',
    spent: '150.50',
    drawer: '-4800.00',
    people: new Map([[1, '150.50']]),
  });
  const after = withLines(book, lines);
  expect(after.balances.me).toBe('4149.50');
});

it('adds lines still on the phone to the balance, the carry-over or the page, each once', () => {
  const [a, b] = [line('-10'), line('-20', { date: '2027-02-11' })];
  const old = line('-5', { date: '2026-12-31', ledger: 'house' });
  const after = withLines(book, [a, b, old]);
  expect(after.balances).toEqual({ me: '70.00', house: '45.00' });
  expect(after.carried).toEqual({ me: '100.00', house: '45.00' });
  expect(after.first_month).toBe('2026-12');
  expect(after.lines).toEqual([b, a]);
  expect(withLines(after, [a, b])).toBe(after);
  const newest = line('-1');
  expect(withLines(after, [newest]).lines).toEqual([b, newest, a]);
});

const holding = (value: string | null, counts_for_zakat: boolean): Holding => ({
  id: ++made,
  name: 'x',
  type: 'amount',
  quantity: '1',
  karat: null,
  counts_for_zakat,
  sort: 1,
  updated_on: '2027-02-01',
  value,
  price: null,
});
const owned: Owned = {
  cash: '1000.00',
  cash_counts: true,
  holdings: [holding('99000.00', true), holding('500000.00', false)],
  nisab: '100000.00',
  spent: { me: {}, house: {} },
};

it('leaves house money out of what I own', () => {
  const after = ownedWithLines(owned, [
    line('-100.00'),
    line('7000.00', { ledger: 'house' }),
    line('-70.00', { ledger: 'house' }),
    line('-30.00', { is_drawer: true }),
  ]);
  expect(wealth(after).total).toBe('599870.00');
  expect(after.spent).toEqual({ me: { '2027-02': '100.00' }, house: { '2027-02': '70.00' } });
});

it('asks for zakat from the nisab up', () => {
  expect(wealth(owned)).toMatchObject({ counted: '100000.00', reached: true, zakat: '2500.00' });
  const less = { ...owned, cash: '999.99' };
  expect(wealth(less)).toMatchObject({ counted: '99999.99', reached: false, zakat: null });
  expect(wealth({ ...owned, cash_counts: false }).counted).toBe('99000.00');
  expect(wealth({ ...owned, nisab: null }).reached).toBe(false);
});
