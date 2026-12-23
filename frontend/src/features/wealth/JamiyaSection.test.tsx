import { fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { ar } from '@/i18n/ar';
import { monthName } from '@/lib/dates';
import { show } from '@/test/render';

import { Jamiyas } from './JamiyaSection';

const january = monthName('2027-01-01');

/** Ten months from November 2026, so January's is the third instalment. */
function fill(opening_date: string, paid: string, fed = true) {
  show(<Jamiyas jamiyas={[]} accounts={[]} />, {
    setup: { opening_date, done: false, profit_rate: '1', balances: {} },
  });
  fireEvent.click(screen.getByText(ar.jamiya.add));
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  type(ar.jamiya.name, 'Circle');
  type(ar.jamiya.instalment, '1000');
  type(ar.jamiya.months, '10');
  type(ar.jamiya.start, '2026-11');
  type(ar.jamiya.turn, '4');
  type(ar.jamiya.paidBefore, paid);
  if (fed) fireEvent.click(screen.getByLabelText(ar.jamiya.fed));
}

it('says not to count the opening month when the app records it', () => {
  fill('2027-01-01', '2');
  expect(screen.getByText(ar.setup.monthRecorded(january))).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('warns when that month was counted, and still lets it be saved', () => {
  fill('2027-01-01', '3');
  expect(screen.getByRole('alert')).toHaveTextContent(ar.jamiya.countedTwice(january, 2));
  expect(screen.getByRole('button', { name: ar.common.save })).toBeEnabled();
});

it('says to count the month when nothing records it', () => {
  fill('2027-01-02', '3');
  expect(screen.getByText(ar.jamiya.notRecorded(january))).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
});

it("does not expect the profit to pay a jam'iya it does not feed", () => {
  fill('2027-01-01', '3', false);
  expect(screen.getByText(ar.jamiya.notRecorded(january))).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
});
