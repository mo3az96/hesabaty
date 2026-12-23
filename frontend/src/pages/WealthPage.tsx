import { Money } from '@/components/Money';
import { Failed, Loading } from '@/components/States';
import { Card } from '@/components/ui/card';
import { AccountPicker } from '@/features/operations/AccountPicker';
import { ar } from '@/i18n/ar';
import { useSummary } from '@/lib/summary';

const isZero = (value: string) => !/[1-9]/.test(value);

export function WealthPage() {
  const summary = useSummary();
  if (summary.isPending) return <Loading />;
  if (summary.isError)
    return <Failed error={summary.error} onRetry={() => void summary.refetch()} />;

  const { accounts, net_worth } = summary.data;
  const lines = Object.entries(net_worth.lines).filter(([, value]) => !isZero(value));

  return (
    <div className="space-y-5">
      <Card className="bg-primary text-primary-foreground">
        <p className="font-semibold">{ar.wealth.total}</p>
        <Money value={net_worth.total} className="text-3xl [&>span]:text-primary-foreground/80" />
        {net_worth.missing_prices.length > 0 && (
          <p className="mt-1 text-sm font-semibold">{ar.home.missingPrices}</p>
        )}
        {lines.length > 0 && (
          <dl className="mt-3 space-y-1 border-t border-primary-foreground/25 pt-3">
            {lines.map(([key, value]) => (
              <div key={key} className="flex justify-between gap-3">
                <dt>{ar.wealth.lines[key as keyof typeof ar.wealth.lines]}</dt>
                <dd>
                  <Money value={value} className="[&>span]:text-primary-foreground/80" />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Card>

      <AccountPicker
        groups={[
          {
            title: ar.transfer.groups.wallets,
            accounts: accounts.filter((a) => a.kind === 'wallet' || a.kind === 'savings'),
          },
          {
            title: ar.transfer.groups.others,
            accounts: accounts.filter(
              // The loan with the household fund is only worth showing while there is one.
              (a) =>
                !['wallet', 'savings', 'house'].includes(a.kind) &&
                (a.kind !== 'fund_loan' || !isZero(a.balance)),
            ),
          },
          {
            title: ar.wealth.houseNote,
            accounts: accounts.filter((a) => a.kind === 'house'),
          },
        ]}
      />
    </div>
  );
}
