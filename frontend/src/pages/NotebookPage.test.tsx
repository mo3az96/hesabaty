import 'fake-indexeddb/auto';

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { AxiosError } from 'axios';
import { beforeEach, expect, it } from 'vitest';

import { http } from '@/lib/api';
import { today } from '@/lib/dates';
import { clearOutbox, loadOutbox } from '@/lib/offline/outbox';
import type { Line, Notebook } from '@/lib/types';
import { show } from '@/test/render';

import { NotebookPage } from './NotebookPage';

const month = today().slice(0, 7);
const old: Line = {
  uuid: 'old',
  version: 1,
  ledger: 'me',
  date: `${month}-01`,
  description: 'القبض',
  amount: '900.00',
  is_drawer: false,
  person_id: null,
};
const book: Notebook = {
  month,
  first_month: '2020-01',
  balances: { me: '1000.00', house: '50.00' },
  carried: { me: '100.00', house: '50.00' },
  lines: [old],
  people: [
    { id: 1, name: 'شخص', archived: false },
    { id: 2, name: 'قديم', archived: true },
  ],
  descriptions: { me: ['بن', 'بنزين', 'إيجار'], house: ['خضار'] },
};

beforeEach(async () => {
  // No connection: everything stays on the phone.
  http.defaults.adapter = (config) =>
    Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config));
  await clearOutbox();
  show(<NotebookPage />, { notebook: { [month]: book } });
  // Mine is selected, whatever the test before left.
  fireEvent.click(screen.getByRole('button', { name: /^فلوسك/ }));
});

const text = () => screen.getByPlaceholderText(/البيان، أو اكتب/);
const amount = () => screen.getByPlaceholderText('المبلغ');
const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } });
const lines = async () => (await loadOutbox()).map(({ line }) => line);

it('records an expense with one line and Enter, and is ready for the next', async () => {
  type(text(), 'بن ١٢٠');
  fireEvent.submit(text().closest('form')!);
  expect(text()).toHaveValue('');
  expect(text()).toHaveFocus();
  await waitFor(async () => expect(await lines()).toHaveLength(1));
  expect((await lines())[0]).toMatchObject({
    description: 'بن',
    amount: '-120',
    ledger: 'me',
    date: today(),
    is_drawer: false,
  });
  // On screen at once, marked as not sent.
  const row = await screen.findByRole('button', { name: /^بن/ });
  expect(within(row).getByRole('img', { name: 'لسه على الموبايل' })).toBeInTheDocument();
  expect(screen.getByText('930')).toBeInTheDocument();
});

it('refuses a line without an amount, and keeps what was typed', async () => {
  type(text(), 'بن');
  fireEvent.click(screen.getByRole('button', { name: 'خارج' }));
  expect(text()).toHaveValue('بن');
  expect(amount()).toHaveFocus();
  expect(await lines()).toHaveLength(0);
});

it('suggests only the description', () => {
  type(text(), 'ب');
  fireEvent.click(screen.getByRole('button', { name: 'بنزين' }));
  expect(text()).toHaveValue('بنزين');
  expect(amount()).toHaveValue('');
  expect(amount()).toHaveFocus();
});

it('offers people for my ledger only, and forgets the choice after saving', async () => {
  expect(screen.queryByRole('button', { name: 'لـقديم' })).toBeNull();
  const chip = screen.getByRole('button', { name: 'لـشخص' });
  fireEvent.click(chip);
  type(text(), 'شيبسي 40');
  fireEvent.click(screen.getByRole('button', { name: 'خارج' }));
  await waitFor(async () => expect(await lines()).toHaveLength(1));
  expect((await lines())[0]).toMatchObject({ person_id: 1 });
  expect(chip).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(screen.getByRole('button', { name: /^فلوس البيت/ }));
  expect(screen.queryByRole('button', { name: 'لـشخص' })).toBeNull();
});

it('moves money from and to the drawer of the selected ledger', async () => {
  fireEvent.click(screen.getByRole('button', { name: /^فلوس البيت/ }));
  type(amount(), '500');
  fireEvent.click(screen.getByRole('button', { name: 'خدت من درج البيت' }));
  await waitFor(async () => expect(await lines()).toHaveLength(1));
  expect((await lines())[0]).toMatchObject({
    ledger: 'house',
    amount: '500',
    is_drawer: true,
    description: 'خدت من درج البيت',
  });
  expect(await screen.findByText('جه من الدرج')).toBeInTheDocument();
  expect(screen.getByText('1,550')).toBeInTheDocument();
});

it('goes back to today after a line of another day', async () => {
  const date = screen.getByLabelText('التاريخ');
  type(date, '2026-12-30');
  type(text(), 'تاكسي 70');
  fireEvent.click(screen.getByRole('button', { name: 'خارج' }));
  expect(date).toHaveValue(today());
  await waitFor(async () => expect((await lines())[0]).toMatchObject({ date: '2026-12-30' }));
});

it('opens a line to edit every field where it is', () => {
  fireEvent.click(screen.getByRole('button', { name: /^القبض/ }));
  expect(screen.getByLabelText('النوع')).toHaveValue('in');
  expect(screen.getByLabelText('الدفتر')).toHaveValue('me');
  expect(screen.getByLabelText('لمين')).toBeInTheDocument();
  expect(screen.getByDisplayValue('900')).toBeInTheDocument();
  expect(screen.getByText('باقي من الشهر اللي فات')).toBeInTheDocument();
});

it("shows one person's lines after touching their total, and all again after a second touch", async () => {
  fireEvent.click(screen.getByRole('button', { name: 'لـشخص' }));
  type(text(), 'شيبسي 40');
  fireEvent.click(screen.getByRole('button', { name: 'خارج' }));
  const total = await screen.findByRole('button', { name: /^شخص: 40/ });

  fireEvent.click(total);
  expect(total).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: /^شيبسي/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^القبض/ })).toBeNull();
  expect(screen.queryByText('باقي من الشهر اللي فات')).toBeNull();

  fireEvent.click(total);
  expect(screen.getByRole('button', { name: /^القبض/ })).toBeInTheDocument();
});
