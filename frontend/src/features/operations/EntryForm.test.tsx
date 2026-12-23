import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { ar } from '@/i18n/ar';
import { addDays, fullDate, today } from '@/lib/dates';
import { saveOrQueue } from '@/lib/offline/save';
import type { Account, Bootstrap, EntryType, KnownDescription } from '@/lib/types';
import { show } from '@/test/render';

import { EntryForm } from './EntryForm';

vi.mock('@/lib/offline/save', () => ({
  saveOrQueue: vi.fn(() => Promise.resolve({ operation: { id: 1, version: 1 } })),
  useUndo: () => vi.fn(),
}));
beforeEach(() => vi.mocked(saveOrQueue).mockClear());

const account = (id: number, kind: Account['kind'], key: string | null, name: string): Account => ({
  id,
  kind,
  key,
  name,
  currency: 'EGP',
  person_id: null,
  archived: false,
  balance: '100.00',
});
const [pocket, drawer, week, houseDrawer, person] = [1, 2, 3, 4, 5];
const accounts = [
  account(pocket, 'wallet', 'pocket', 'Pocket'),
  account(drawer, 'wallet', 'drawer', 'Drawer'),
  account(week, 'house', 'house_week', 'Week'),
  account(houseDrawer, 'house', 'house_drawer', 'House drawer'),
  account(person, 'person', null, 'Person A'),
];

function form(kind: EntryType, lastPaidBy: number, startWith?: number) {
  const known: KnownDescription = {
    type: kind,
    description: 'Lunch',
    times: 3,
    category_id: 7,
    person_id: 9,
    account_id: lastPaidBy,
    amount: '50.00',
  };
  const data: Bootstrap = {
    accounts,
    categories: [
      {
        id: 7,
        name: 'Food',
        direction: kind === 'income' ? 'income' : 'expense',
        archived: false,
        fixed: false,
        automatic: false,
      },
    ],
    people: [{ id: 9, name: 'Person B', archived: false }],
    contributors: [],
    fixed_items: [],
    weekly_budget: null,
    usd: null,
    descriptions: [known],
    transfers: [],
  };
  show(<EntryForm data={data} kind={kind} account={startWith} />);
}

async function save() {
  fireEvent.change(screen.getByLabelText(ar.entry.amount), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: ar.common.save }));
  await vi.waitFor(() => expect(screen.getByLabelText(ar.entry.amount)).toHaveValue(''));
  return vi.mocked(saveOrQueue).mock.lastCall![0];
}

it.each<[string, EntryType, number, number | undefined, number]>([
  ['not the person who paid last time', 'expense', person, undefined, pocket],
  ['my own wallet', 'expense', drawer, undefined, drawer],
  ['nothing over a person chosen before', 'expense', person, person, person],
  ['not my wallet for the household', 'house_expense', pocket, undefined, week],
  ['a wallet of the household', 'house_expense', houseDrawer, undefined, houseDrawer],
  ['my own wallet for an income', 'income', pocket, undefined, pocket],
])('a suggestion brings back %s', async (_, kind, lastPaidBy, startWith, expected) => {
  form(kind, lastPaidBy, startWith);
  fireEvent.click(screen.getByRole('button', { name: 'Lunch' }));
  // The category and the person it was for still come back.
  expect(await save()).toMatchObject({ account_id: expected, category_id: 7, person_id: 9 });
});

it.each([
  ['the usual wallet', undefined, pocket],
  ['who it was opened for', person, person],
])('starts over after saving: today, %s, details closed', async (_, startWith, account) => {
  const yesterday = addDays(today(), -1);
  const notice = `${ar.entry.onDate} ${fullDate(yesterday)}`;
  form('expense', pocket, startWith);
  expect(screen.queryByText(new RegExp(ar.entry.onDate))).toBeNull();

  const describe = () =>
    fireEvent.change(screen.getByLabelText(ar.entry.description), { target: { value: 'x' } });
  describe();
  fireEvent.click(screen.getByRole('button', { name: 'Drawer' }));
  fireEvent.click(screen.getByRole('button', { name: ar.common.details }));
  fireEvent.change(screen.getByLabelText(ar.entry.date), { target: { value: yesterday } });
  expect(screen.getByText(notice)).toBeInTheDocument();
  expect(await save()).toMatchObject({ account_id: drawer, date: yesterday });

  expect(screen.queryByText(notice)).toBeNull();
  expect(screen.queryByLabelText(ar.entry.date)).toBeNull();
  describe();
  expect(await save()).toMatchObject({ account_id: account, date: today() });
});
