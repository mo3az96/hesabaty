import { Money } from '@/components/Money';
import { ar } from '@/i18n/ar';
import type { Account } from '@/lib/types';

/** Where an expense comes out of, and what is in there now. Nothing to choose. */
export function PaidFrom({ account }: { account: Account }) {
  return (
    <p className="text-sm text-muted-foreground">
      {ar.entry.from} {account.name}:{' '}
      <Money value={account.balance} currency={account.currency} className="font-bold" />
    </p>
  );
}
