import { Wallet } from 'lucide-react';

import { Money } from '@/components/Money';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { add, isNegative } from '@/lib/money';
import type { Account } from '@/lib/types';
import { cn } from '@/lib/utils';

/** What is really in the wallet I carry: my own money, and this week's money of the house. */
export function WalletCard({
  mine,
  house,
  selectedId,
  onTap,
}: {
  mine: Account;
  house: Account;
  selectedId: number | null;
  onTap: (account: Account) => void;
}) {
  const total = add(mine.balance, house.balance);
  const tone = (value: string) => (isNegative(value) ? 'text-expense' : '');

  return (
    <Card>
      <CardTitle className="mb-1 flex items-center gap-2">
        <Wallet className="size-4" />
        {ar.home.inWallet}
      </CardTitle>
      <Money value={total} className={`text-3xl ${tone(total)}`} />
      <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3">
        {(
          [
            [ar.home.walletMine, mine],
            [ar.home.walletHouse, house],
          ] as const
        ).map(([label, account]) => (
          <button
            key={account.id}
            type="button"
            aria-pressed={account.id === selectedId}
            onClick={() => onTap(account)}
            className={cn(
              'min-h-16 min-w-0 rounded-lg border p-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              account.id === selectedId
                ? 'border-primary bg-accent ring-1 ring-primary'
                : 'hover:bg-accent/50',
            )}
          >
            <span className="block text-sm text-muted-foreground">{label}</span>
            <Money value={account.balance} className={`text-lg ${tone(account.balance)}`} />
          </button>
        ))}
      </div>
    </Card>
  );
}
