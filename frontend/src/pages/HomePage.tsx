import { ArrowLeftRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Money } from '@/components/Money';
import { Failed, Loading } from '@/components/States';
import { Card, CardTitle } from '@/components/ui/card';
import { UnpaidItems } from '@/features/month/FixedItems';
import { Reminders } from '@/features/month/Reminders';
import { WalletCard } from '@/features/month/WalletCard';
import { LastUpdate } from '@/features/outbox/LastUpdate';
import { AccountPicker } from '@/features/operations/AccountPicker';
import { ar } from '@/i18n/ar';
import { useBootstrap } from '@/lib/data';
import { isNegative } from '@/lib/money';
import { useSummary } from '@/lib/summary';
import type { Account } from '@/lib/types';
import { cn } from '@/lib/utils';

const action =
  'flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-center font-bold leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5 [&_svg]:shrink-0';

export function HomePage() {
  const summary = useSummary();
  const data = useBootstrap().data;
  const habits = data?.transfers ?? [];

  if (summary.isPending) return <Loading />;
  if (summary.isLoadingError)
    return <Failed error={summary.error} onRetry={() => void summary.refetch()} />;

  const { accounts, month, net_worth, week, unpaid, reminders } = summary.data;
  const byKey = (key: string) => accounts.find((a) => a.key === key);
  const [pocket, drawer] = [byKey('pocket'), byKey('drawer')];
  const houseWeek = byKey('house_week');
  const cash = accounts.filter((a) => ['wallet', 'savings', 'house'].includes(a.kind));
  // Both are in the card above the others.
  const carried = pocket && houseWeek ? [pocket, houseWeek] : [];
  const rest = cash.filter(
    (a) =>
      a !== pocket &&
      a !== drawer &&
      !carried.includes(a) &&
      (a.kind === 'house' || !/^-?0*(\.0+)?$/.test(a.balance)),
  );
  // "Took from the drawer" is always there; the user's other habits follow it.
  const others = habits
    .filter((t) => !(t.from === drawer?.id && t.to === pocket?.id))
    .map((t) => [accounts.find((a) => a.id === t.from), accounts.find((a) => a.id === t.to)])
    .filter((pair): pair is [Account, Account] => !!pair[0] && !!pair[1])
    .slice(0, 2);

  return (
    <div className="space-y-4">
      <Reminders reminders={reminders} accounts={accounts} />
      <AccountPicker
        card={
          pocket && houseWeek
            ? {
                accounts: carried,
                render: (selectedId, tap) => (
                  <WalletCard mine={pocket} house={houseWeek} selectedId={selectedId} onTap={tap} />
                ),
              }
            : undefined
        }
        groups={[
          {
            accounts: [...(carried.length ? [] : [pocket]), drawer, ...rest].filter(
              (a): a is Account => !!a,
            ),
          },
        ]}
      />

      <div className="flex gap-2">
        <Link to="/add" className={`${action} bg-primary text-primary-foreground`}>
          <Plus />
          {ar.entry.expense}
        </Link>
        <Link to="/transfer" className={`${action} bg-accent text-accent-foreground`}>
          <ArrowLeftRight />
          {ar.entry.transfer}
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {pocket && drawer && (
          <Link
            to={`/transfer?from=${drawer.id}&to=${pocket.id}`}
            className={`${action} basis-[45%] border bg-card text-sm`}
          >
            {ar.transfer.fromDrawer}
          </Link>
        )}
        {others.map(([from, to]) => (
          <Link
            key={`${from.id}-${to.id}`}
            to={`/transfer?from=${from.id}&to=${to.id}`}
            className={`${action} basis-[45%] border bg-card text-sm`}
          >
            {from.name} ← {to.name}
          </Link>
        ))}
      </div>

      <Card className={cn('relative', month && 'hover:bg-accent/50')}>
        <div className="flex items-start justify-between">
          <CardTitle>
            {month ? (
              // The whole card is this link; payday lies above it.
              <Link
                to="/reports"
                aria-label={`${ar.nav.reports}، ${month.label}`}
                className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {month.label}
              </Link>
            ) : (
              ar.home.month
            )}
          </CardTitle>
          <Link
            to="/payday"
            className="relative z-10 -mt-2.5 flex h-11 items-center px-2 font-bold text-primary"
          >
            {ar.payday.title}
          </Link>
        </div>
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

      {week && (
        <Link
          to="/house"
          className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 hover:bg-accent/50"
        >
          <span>
            <span className="block font-bold">{ar.home.houseWeek}</span>
            <span className="text-sm text-muted-foreground">
              {ar.house.daysLeft}: {week.days_left}
            </span>
          </span>
          <Money
            value={week.left ?? '0'}
            className={`text-xl ${isNegative(week.left ?? '0') ? 'text-expense' : ''}`}
          />
        </Link>
      )}
      {data && <UnpaidItems data={data} unpaid={unpaid} />}

      <Link
        to="/wealth"
        className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 hover:bg-accent/50"
      >
        <span>
          <span className="block font-bold">{ar.home.netWorth}</span>
          {net_worth.missing_prices.length > 0 && (
            <span className="text-sm text-warning">{ar.home.missingPrices}</span>
          )}
        </span>
        <Money value={net_worth.total} className="text-xl" />
      </Link>
      <p className="text-center text-sm text-muted-foreground">
        <LastUpdate />
      </p>
    </div>
  );
}
