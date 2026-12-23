import { cleanup, fireEvent, screen } from '@testing-library/react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';

import { ar } from '@/i18n/ar';
import { addDays, fullDate, today } from '@/lib/dates';
import { saveOperation } from '@/lib/data';
import { saveOrQueue } from '@/lib/offline/save';
import type { Account, Bootstrap, EntryType, KnownDescription, Operation } from '@/lib/types';
import { show } from '@/test/render';

import { EntryForm } from './EntryForm';

vi.mock('@/lib/offline/save', () => ({
  saveOrQueue: vi.fn(() => Promise.resolve({ operation: { id: 1, version: 1 } })),
  useUndo: () => vi.fn(),
}));
vi.mock('@/lib/data', async (original) => ({
  ...(await original<typeof import('@/lib/data')>()),
  saveOperation: vi.fn(() => Promise.resolve({ id: 1, version: 2 })),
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

function form(
  kind: EntryType,
  {
    lastPaidBy = pocket,
    paidBy,
    editing,
  }: { lastPaidBy?: number; paidBy?: number; editing?: Operation } = {},
) {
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
  const page = <EntryForm data={data} kind={kind} account={paidBy} editing={editing} />;
  show(
    <Routes>
      <Route path="/" element={page} />
      <Route path="/transfer" element={<Elsewhere />} />
    </Routes>,
  );
}

/** Stands in for the transfer page. */
function Elsewhere() {
  const navigate = useNavigate();
  return <button onClick={() => void navigate(-1)}>{useLocation().search}</button>;
}

const describeIt = () =>
  fireEvent.change(screen.getByLabelText(ar.entry.description), { target: { value: 'x' } });
const openDetails = () => fireEvent.click(screen.getByRole('button', { name: ar.common.details }));

async function save() {
  fireEvent.change(screen.getByLabelText(ar.entry.amount), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: ar.common.save }));
  await vi.waitFor(() => expect(screen.getByLabelText(ar.entry.amount)).toHaveValue(''));
  return vi.mocked(saveOrQueue).mock.lastCall![0];
}

it.each<[EntryType, number]>([
  ['expense', pocket],
  ['house_expense', week],
  ['income', drawer],
])('a new %s uses its usual wallet, whatever was used last time', async (kind, expected) => {
  for (const lastPaidBy of [pocket, drawer, week, houseDrawer, person]) {
    form(kind, { lastPaidBy });
    fireEvent.click(screen.getByRole('button', { name: 'Lunch' }));
    // The category and the person it was for do come back.
    expect(await save()).toMatchObject({ account_id: expected, category_id: 7, person_id: 9 });
    cleanup();
  }
});

it('asks where from only for an income', () => {
  form('expense');
  expect(screen.queryByRole('button', { name: 'Drawer' })).toBeNull();
  expect(screen.getByText(/Pocket/)).toHaveTextContent(`${ar.entry.from} Pocket: 100`);
  cleanup();
  form('house_expense');
  expect(screen.getByText(/Week/)).toHaveTextContent(`${ar.entry.from} Week: 100`);
  cleanup();
  form('income');
  expect(screen.getByRole('button', { name: 'Drawer' })).toBeInTheDocument();
});

it('someone paid it for me: says so, and is off again after saving', async () => {
  form('expense');
  describeIt();
  openDetails();
  fireEvent.change(screen.getByLabelText(ar.entry.paidForMe), { target: { value: person } });
  expect(screen.getByText(ar.entry.paidBy('Person A'))).toBeInTheDocument();
  expect(await save()).toMatchObject({ account_id: person });

  expect(screen.queryByText(ar.entry.paidBy('Person A'))).toBeNull();
  describeIt();
  expect(await save()).toMatchObject({ account_id: pocket });
});

it('opened for a person, it starts with them and goes back to my wallet', async () => {
  form('expense', { paidBy: person });
  expect(screen.getByText(ar.entry.paidBy('Person A'))).toBeInTheDocument();
  describeIt();
  expect(await save()).toMatchObject({ account_id: person });
  describeIt();
  expect(await save()).toMatchObject({ account_id: pocket });
});

it('a household item from my own money: says so, and is off again after saving', async () => {
  form('house_expense');
  describeIt();
  openDetails();
  fireEvent.click(screen.getByLabelText(ar.entry.ownMoney));
  expect(screen.getByText(ar.entry.ownMoneyForHouse)).toBeInTheDocument();
  expect(await save()).toMatchObject({ account_id: pocket });

  expect(screen.queryByText(ar.entry.ownMoneyForHouse)).toBeNull();
  describeIt();
  expect(await save()).toMatchObject({ account_id: week });
});

it('starts over from today after saving, with the details closed', async () => {
  const yesterday = addDays(today(), -1);
  const notice = `${ar.entry.onDate} ${fullDate(yesterday)}`;
  form('expense');
  expect(screen.queryByText(new RegExp(ar.entry.onDate))).toBeNull();
  describeIt();
  openDetails();
  fireEvent.change(screen.getByLabelText(ar.entry.date), { target: { value: yesterday } });
  expect(screen.getByText(notice)).toBeInTheDocument();
  expect(await save()).toMatchObject({ date: yesterday });

  expect(screen.queryByText(notice)).toBeNull();
  expect(screen.queryByLabelText(ar.entry.date)).toBeNull();
  describeIt();
  expect(await save()).toMatchObject({ date: today() });
});

it.each<[string, EntryType, number]>([
  ['an expense', 'expense', drawer],
  ['a household item from its drawer', 'house_expense', houseDrawer],
  ['a household item from my drawer', 'house_expense', drawer],
])('editing %s keeps where it was paid from', async (_, type, account_id) => {
  vi.mocked(saveOperation).mockClear();
  const editing = {
    id: 1,
    uuid: 'u',
    type,
    date: today(),
    description: 'Old',
    note: null,
    category_id: null,
    person_id: null,
    version: 1,
    input: { amount: '30', account_id },
  } as Operation;
  form('expense', { editing });
  const name = accounts.find((a) => a.id === account_id)!.name;
  expect(screen.getByText(new RegExp(`${name}:`))).toBeInTheDocument();
  // Looking at the other kind and coming back changes nothing either.
  const other = type === 'expense' ? ar.entry.household : ar.entry.personal;
  const same = type === 'expense' ? ar.entry.personal : ar.entry.household;
  fireEvent.click(screen.getByText(other));
  fireEvent.click(screen.getByText(same));
  fireEvent.click(screen.getByRole('button', { name: ar.common.save }));
  await vi.waitFor(() => expect(saveOperation).toHaveBeenCalled());
  expect(vi.mocked(saveOperation).mock.lastCall![0]).toMatchObject({ type, account_id });
});

it.each<[EntryType, number, string]>([
  ['expense', pocket, `?from=${drawer}&to=${pocket}&amount=30.00`],
  ['house_expense', week, `?from=${houseDrawer}&to=${week}&amount=30.00`],
])(
  'short of money for an %s: tops up the wallet and comes back',
  async (kind, wallet, transfer) => {
    vi.mocked(saveOrQueue).mockImplementationOnce(async (_, instead) => {
      const other = instead!([{ account_id: wallet, amount: '30.00' }])!;
      expect(other.action).toBe(ar.entry.topUp);
      await other.run();
      return null;
    });
    form(kind);
    describeIt();
    fireEvent.change(screen.getByLabelText(ar.entry.amount), { target: { value: '130' } });
    openDetails();
    fireEvent.change(screen.getByLabelText(ar.entry.note), { target: { value: 'my note' } });
    fireEvent.click(screen.getByRole('button', { name: ar.common.save }));

    fireEvent.click(await screen.findByRole('button', { name: transfer }));
    expect(await screen.findByLabelText(ar.entry.amount)).toHaveValue('130');
    expect(screen.getByLabelText(ar.entry.note)).toHaveValue('my note');
    fireEvent.click(screen.getByRole('button', { name: ar.common.save }));
    await vi.waitFor(() => expect(screen.getByLabelText(ar.entry.amount)).toHaveValue(''));
    const [first, second] = vi.mocked(saveOrQueue).mock.calls.map(([input]) => input);
    expect(second).toEqual(first);
    expect(second).toMatchObject({ type: kind, account_id: wallet, description: 'x' });
  },
);

it('offers no transfer for a wallet that has no drawer behind it', async () => {
  form('expense');
  describeIt();
  await save();
  const instead = vi.mocked(saveOrQueue).mock.lastCall![1]!;
  expect(instead([{ account_id: drawer, amount: '5.00' }])).toBeUndefined();
});
