import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { show } from '@/test/render';

import { AddToProject } from './AddToProject';

const open = (hasProfit: boolean, onClose = vi.fn()) => {
  show(<AddToProject projectId={8} hasProfit={hasProfit} onClose={onClose} />, {
    setup: {
      opening_date: '2027-01-01',
      done: true,
      profit_rate: '1',
      balances: { 8: '100000.00' },
    },
  });
  return onClose;
};

it('still offers the transfer from a wallet', () => {
  open(false);
  expect(screen.getByText(ar.project.fromWallet)).toHaveAttribute('href', '/transfer?to=8');
});

it('replaces the starting amount through the setup, and says what that means', async () => {
  const put = vi.spyOn(http, 'put').mockResolvedValue({});
  const onClose = open(true);
  fireEvent.click(screen.getByText(ar.project.before));
  const amount = screen.getByLabelText(ar.project.starting);
  expect(amount).toHaveValue('100000');
  expect(screen.getByText(ar.project.startingHint)).toBeInTheDocument();
  expect(screen.getByText(ar.project.profitStays)).toBeInTheDocument();
  fireEvent.change(amount, { target: { value: '120000' } });
  fireEvent.click(screen.getByText(ar.common.save));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(put).toHaveBeenCalledExactlyOnceWith('/setup', { balances: { 8: '120000' } });
});

it('says nothing about past months before any profit is recorded', () => {
  open(false);
  fireEvent.click(screen.getByText(ar.project.before));
  expect(screen.queryByText(ar.project.profitStays)).toBeNull();
});
