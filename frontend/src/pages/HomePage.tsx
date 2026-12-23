import { useQuery } from '@tanstack/react-query';

import { Money } from '@/components/Money';
import { Failed, Loading } from '@/components/States';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { isNegative } from '@/lib/money';
import type { Summary } from '@/lib/types';

export function HomePage() {
  const summary = useQuery({
    queryKey: ['summary'],
    queryFn: async () => (await http.get<{ data: Summary }>('/summary')).data.data,
  });

  if (summary.isPending) return <Loading />;
  if (summary.isError)
    return <Failed error={summary.error} onRetry={() => void summary.refetch()} />;

  const { accounts, month, net_worth } = summary.data;
  const onHand = accounts.filter((a) => a.key === 'pocket' || a.key === 'drawer');

  return (
    <div className="space-y-3">
      <Card className="bg-primary text-primary-foreground">
        <CardTitle className="text-primary-foreground/90">{ar.home.wallets}</CardTitle>
        <div className="grid grid-cols-2 divide-x divide-x-reverse divide-primary-foreground/25">
          {onHand.map((account) => (
            <div key={account.id} className="min-w-0 px-3 first:ps-0 last:pe-0">
              <p className="font-semibold">{account.name}</p>
              <Money
                value={account.balance}
                className="text-2xl [&>span]:text-primary-foreground/80"
              />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardTitle>{month ? month.label : ar.home.month}</CardTitle>
        {month ? (
          <dl className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                [ar.home.income, month.income, 'text-income'],
                [ar.home.expense, month.expense, 'text-expense'],
                [ar.home.left, month.left, isNegative(month.left) ? 'text-expense' : ''],
              ] as const
            ).map(([label, value, tone]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd>
                  <Money value={value} className={`text-lg ${tone}`} />
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-muted-foreground">{ar.home.noMonth}</p>
        )}
      </Card>

      <Card className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold">{ar.home.netWorth}</h2>
          {net_worth.missing_prices.length > 0 && (
            <p className="text-sm text-warning">{ar.home.missingPrices}</p>
          )}
        </div>
        <Money value={net_worth.total} className="text-xl" />
      </Card>
    </div>
  );
}
