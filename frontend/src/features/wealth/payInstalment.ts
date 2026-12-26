import { isNegative, subtract } from '@/lib/money';
import type { Account } from '@/lib/types';

/** Opens the transfer that pays an instalment: out of the profit due when that covers it, otherwise I choose. */
export function payInstalment(accounts: Account[], jamiyaAccount: number | string, amount: string) {
  const due = accounts.find((a) => a.key === 'profit_due');
  const covers = due && !isNegative(subtract(due.balance, amount));
  return `/transfer?to=${jamiyaAccount}${covers ? `&from=${due.id}` : ''}`;
}
