import { Wallet } from 'lucide-react';

import { Money } from '@/components/Money';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { add, isNegative } from '@/lib/money';
import type { Account } from '@/lib/types';

/** What is really in the wallet I carry: my own money, and this week's money of the house. */
export function WalletCard({ mine, house }: { mine: Account; house: Account }) {
  const total = add(mine.balance, house.balance);
  const tone = (value: string) => (isNegative(value) ? 'text-expense' : '');

  return (
    <Card>
      <CardTitle className="mb-1 flex items-center gap-2">
        <Wallet className="size-4" />
        {ar.home.inWallet}
      </CardTitle>
      <Money value={total} className={`text-3xl ${tone(total)}`} />
      <dl className="mt-3 grid grid-cols-2 gap-2 border-t pt-3">
        {(
          [
            [ar.home.walletMine, mine.balance],
            [ar.home.walletHouse, house.balance],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd>
              <Money value={value} className={`text-lg ${tone(value)}`} />
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
