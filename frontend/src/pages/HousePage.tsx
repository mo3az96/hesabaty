import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ChevronLeft, ChevronRight, Plus, ShoppingBasket } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Empty, Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { WithData } from '@/components/WithData';
import { BudgetCard } from '@/features/house/BudgetCard';
import { StartWeekSheet, WeekBudgetSheet } from '@/features/house/WeekSheets';
import { ConfirmSheet } from '@/features/operations/ConfirmSheet';
import { OperationList } from '@/features/operations/OperationList';
import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { dayName } from '@/lib/dates';
import { formatAmount, isNegative, isPositive } from '@/lib/money';
import type { Bootstrap, Household, HouseWeek, Operation } from '@/lib/types';
import { cn } from '@/lib/utils';

function Step({
  label,
  back,
  disabled,
  onClick,
}: {
  label: string;
  back?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button variant="ghost" size="icon" aria-label={label} disabled={disabled} onClick={onClick}>
      {back ? <ChevronRight /> : <ChevronLeft />}
    </Button>
  );
}

function Expenses({ data, week }: { data: Bootstrap; week: HouseWeek }) {
  const params = { scope: 'household', direction: 'expense', from: week.start, to: week.end };
  const list = useQuery({
    queryKey: ['operations', 'house', params],
    queryFn: async () =>
      (await http.get<{ data: Operation[] }>('/operations', { params })).data.data,
  });

  return (
    <section>
      <h2 className="mb-1.5 text-sm font-bold text-muted-foreground">{ar.house.expenses}</h2>
      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <Failed error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <Empty icon={ShoppingBasket} text={ar.house.noExpenses} />
      ) : (
        <OperationList operations={list.data} data={data} />
      )}
    </section>
  );
}

function Contributions({ house, data }: { house: Household; data: Bootstrap }) {
  const [paying, setPaying] = useState<Household['contributions'][number] | null>(null);
  const wallets = data.accounts.filter(
    (a) => !a.archived && (a.kind === 'wallet' || a.kind === 'savings') && a.currency === 'EGP',
  );
  const drawer = data.accounts.find((a) => a.key === 'house_drawer');
  const missing = (c: { amount: string; received: string }) =>
    // Whole piastres, so nothing is rounded.
    BigInt(c.amount.replace('.', '')) - BigInt(c.received.replace('.', ''));

  return (
    <Card>
      <CardTitle className="mb-1">{ar.house.contributions}</CardTitle>
      {house.contributions.length === 0 ? (
        <Link
          to="/settings/contributors"
          className="flex min-h-11 items-center font-bold text-primary"
        >
          {ar.house.noContributors}
        </Link>
      ) : (
        <ul className="divide-y">
          {house.contributions.map((c) => (
            <li key={c.id} className="flex min-h-14 items-center gap-3 py-1.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.name}</span>
                <span className="text-sm text-muted-foreground">
                  {missing(c) <= 0n
                    ? `${ar.house.full}: ${formatAmount(c.received)}`
                    : `${ar.house.received} ${formatAmount(c.received)} ${ar.house.of} ${formatAmount(c.amount)}`}
                </span>
              </span>
              <Button
                variant={missing(c) <= 0n ? 'ghost' : 'soft'}
                aria-label={`${ar.house.confirm} ${c.name}`}
                onClick={() => setPaying(c)}
              >
                {missing(c) <= 0n ? <Plus /> : ar.house.confirm}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {paying && (
        <ConfirmSheet
          title={paying.name}
          amount={
            missing(paying) > 0n
              ? String(missing(paying))
                  .padStart(3, '0')
                  .replace(/(\d\d)$/, '.$1')
              : ''
          }
          wallets={paying.is_me ? wallets : undefined}
          walletId={wallets.find((a) => a.key === 'drawer')?.id}
          build={(account_id) =>
            paying.is_me
              ? { type: 'transfer', account_id, to_account_id: drawer!.id, as_loan: false }
              : { type: 'house_contribution', contributor_id: paying.id }
          }
          onClose={() => setPaying(null)}
        />
      )}
    </Card>
  );
}

function Plan({ house }: { house: Household }) {
  const [editing, setEditing] = useState<HouseWeek | null>(null);
  const plan = house.plan;
  if (!plan) return null;
  const short = isNegative(plan.difference);

  return (
    <Card>
      <CardTitle>{ar.house.plan}</CardTitle>
      <ul className="-mx-2 mb-3">
        {house.weeks.map((week) => (
          <li key={week.start}>
            <button
              type="button"
              onClick={() => setEditing(week)}
              className={cn(
                'flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-start hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                week.current && 'font-bold',
              )}
            >
              <span>
                {dayName(week.start)}
                {week.days < 7 && (
                  <span className="text-sm text-muted-foreground">
                    {' '}
                    ({week.days} {ar.house.days}، {ar.house.modes[week.mode]})
                  </span>
                )}
              </span>
              <Money value={week.budget ?? '0'} />
            </button>
          </li>
        ))}
      </ul>
      <dl className="space-y-1.5 border-t pt-3">
        <Row label={ar.house.cost}>
          <Money value={plan.cost} />
        </Row>
        <Row label={ar.house.expected}>
          <Money value={plan.expected} />
        </Row>
        <Row
          label={
            <span className={cn('font-bold', short && 'text-warning')}>
              {short
                ? ar.house.shortfall
                : isPositive(plan.difference)
                  ? ar.house.surplus
                  : ar.house.enough}
            </span>
          }
        >
          <Money
            value={plan.difference.replace('-', '')}
            className={short ? 'text-warning' : 'text-income'}
          />
        </Row>
        {isPositive(plan.carried) && (
          <Row label={ar.house.carried}>
            <Money value={plan.carried} />
          </Row>
        )}
      </dl>
      {editing && <WeekBudgetSheet week={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function House({ house, data }: { house: Household; data: Bootstrap }) {
  const [params, setParams] = useSearchParams();
  const now = house.weeks.findIndex((w) => w.current);
  const [index, setIndex] = useState(now >= 0 ? now : house.weeks.length - 1);
  const [starting, setStarting] = useState(params.has('start') && now >= 0);
  const month = house.month!;
  const week = house.weeks[Math.min(index, house.weeks.length - 1)]!;
  const loan = house.loan;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Step
          back
          label={ar.house.previousMonth}
          disabled={!month.previous}
          onClick={() => setParams({ month: String(month.previous) })}
        />
        <p className="font-bold">{month.label}</p>
        <Step
          label={ar.house.nextMonth}
          disabled={!month.next}
          onClick={() => setParams({ month: String(month.next) })}
        />
      </div>

      <Card className="space-y-3">
        <div className="-mx-2 -mt-2 flex items-center justify-between">
          <Step
            back
            label={ar.house.previousWeek}
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          />
          <p className="text-center text-sm font-bold text-muted-foreground">
            {ar.house.week} {index + 1} {ar.house.of} {house.weeks.length}
            <span className="block font-semibold">
              {dayName(week.start)} - {dayName(week.end)}
            </span>
          </p>
          <Step
            label={ar.house.nextWeek}
            disabled={index >= house.weeks.length - 1}
            onClick={() => setIndex(index + 1)}
          />
        </div>
        {week.left !== null && (
          <div className="text-center">
            <p className="text-sm text-muted-foreground">
              {week.current ? ar.house.left : ar.house.leftThen}
            </p>
            <Money
              value={week.left}
              className={cn('text-4xl', isNegative(week.left) && 'text-expense')}
            />
          </div>
        )}
        <dl className="grid grid-cols-3 gap-2 text-center">
          <div>
            <dt className="text-sm text-muted-foreground">{ar.house.spent}</dt>
            <dd>
              <Money value={week.spent} />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">{ar.house.budget}</dt>
            <dd>{week.budget ? <Money value={week.budget} /> : '-'}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">
              {week.current ? ar.house.daysLeft : ar.house.days}
            </dt>
            <dd className="font-extrabold">{week.days_left ?? week.days}</dd>
          </div>
        </dl>
        {week.current && !week.started && (
          <div className="space-y-2">
            <p className="text-center text-sm font-semibold text-warning">{ar.house.notStarted}</p>
            <Button className="w-full" onClick={() => setStarting(true)}>
              {ar.house.start}
            </Button>
          </div>
        )}
        {week.current && (
          <Link
            to="/add?kind=house"
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-accent font-bold text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-5" />
            {ar.house.addExpense}
          </Link>
        )}
      </Card>

      <Card>
        <dl className="space-y-1.5">
          <Row label={ar.house.drawer}>
            <Money
              value={house.drawer}
              className={isNegative(house.drawer) ? 'text-expense' : ''}
            />
          </Row>
          {/[1-9]/.test(loan) && (
            <Row label={isNegative(loan) ? ar.house.iOwe : ar.house.owesMe}>
              <Money value={loan.replace('-', '')} />
            </Row>
          )}
        </dl>
      </Card>

      <Expenses data={data} week={week} />
      <Contributions house={house} data={data} />
      {house.weekly_budget ? <Plan house={house} /> : <BudgetCard />}

      {starting && (
        <StartWeekSheet
          house={house}
          week={house.weeks[now]!}
          onClose={() => {
            setStarting(false);
            if (params.has('start')) setParams({}, { replace: true });
          }}
        />
      )}
    </div>
  );
}

export function HousePage() {
  const [params] = useSearchParams();
  const month = params.get('month');
  const house = useQuery({
    queryKey: ['household', month],
    queryFn: async () =>
      (await http.get<{ data: Household }>('/household', { params: { month } })).data.data,
  });

  if (house.isPending) return <Loading />;
  if (house.isError) return <Failed error={house.error} onRetry={() => void house.refetch()} />;
  if (!house.data.month)
    return (
      <div className="space-y-4">
        <Empty icon={CalendarPlus} text={ar.house.noMonth} />
        <Link
          to="/settings/months"
          className="flex h-12 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground"
        >
          {ar.house.startMonth}
        </Link>
      </div>
    );

  return (
    <WithData>
      {(data) => <House key={house.data.month!.id} house={house.data} data={data} />}
    </WithData>
  );
}
