import { fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { FixedItemList } from '@/features/manage/lists';
import { ar } from '@/i18n/ar';
import { monthName } from '@/lib/dates';
import type { Account, Bootstrap, Jamiya, Wealth } from '@/lib/types';
import { show } from '@/test/render';

import { Jamiyas } from './JamiyaSection';
import { payInstalment } from './payInstalment';
import { ProfitSplitCard } from './ProfitSplitCard';

const due = (balance: string) => [{ id: 9, key: 'profit_due', balance } as Account];

const share: Jamiya = {
  ...{ id: 1, account_id: 21, name: 'Share A', instalment: '1000.00', payout: '9500.00' },
  ...{ months: 10, start_month: '2026-11-01', my_turn: 4, paid_before: 3, received_before: false },
  ...{ fed_by_profit: true, total_payout: '9500.00', paid: '3000.00', received: '0.00' },
  ...{ remaining: '1000.00', payout_month: '2027-02-01', last_month: '2027-08-01' },
  ...{ months_left: 7, payout_due: false },
};

it('starts another share with the same months, start and flags, and the rest empty', () => {
  show(<Jamiyas jamiyas={[share]} accounts={due('0.00')} />, {
    setup: { opening_date: '2027-01-01', done: false, profit_rate: '1', balances: {} },
  });
  fireEvent.click(screen.getByText(ar.jamiya.addShare));
  const value = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
  expect(value(ar.jamiya.months)).toBe('10');
  expect(value(ar.jamiya.start)).toBe('2026-11');
  expect(screen.getByLabelText(ar.jamiya.fed)).toBeChecked();
  for (const label of ['name', 'instalment', 'turn', 'payout'] as const)
    expect(value(ar.jamiya[label])).toBe('');
  // The new share is warned about like the first one.
  expect(screen.getByRole('alert')).toHaveTextContent(
    ar.jamiya.countedTwice(monthName('2027-01-01'), 2),
  );
});

it('pays an instalment from the profit due only when that covers it', () => {
  expect(payInstalment(due('1000.00'), 21, '1000.00')).toBe('/transfer?to=21&from=9');
  expect(payInstalment(due('999.99'), 21, '1000.00')).toBe('/transfer?to=21');
});

it('shows where the next profit goes, and warns when it is not enough', () => {
  const project = {
    next_profit: '1200.00',
    next_date: '2027-02-01',
    split: {
      lines: [
        { kind: 'jamiya', id: 1, name: 'Share A', needed: '1000.00', paid: '1000.00' },
        { kind: 'jamiya', id: 2, name: 'Share B', needed: '500.00', paid: '200.00' },
        { kind: 'fixed', id: 1, name: 'Fund', needed: '300.00', paid: '0.00' },
      ],
      left: '0.00',
      over: '600.00',
    },
  } as unknown as Wealth['project'];
  show(<ProfitSplitCard project={project} />);
  expect(screen.getByText(ar.project.partlyCovered('200'))).toBeInTheDocument();
  expect(screen.getByText(ar.project.leftToMe)).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(ar.project.over('600'));
});

it('offers a last month only for what the profit pays', () => {
  const data = { fixed_items: [], categories: [], people: [] } as unknown as Bootstrap;
  show(<FixedItemList data={data} />);
  fireEvent.click(screen.getByText(ar.common.add));
  expect(screen.queryByLabelText(ar.fixed.lastMonth)).toBeNull();
  fireEvent.click(screen.getByLabelText(ar.fixed.fed));
  expect(screen.getByLabelText(ar.fixed.lastMonth)).toBeInTheDocument();
});
