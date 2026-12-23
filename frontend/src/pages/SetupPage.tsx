import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, CircleCheckBig } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BudgetCard } from '@/features/house/BudgetCard';
import { DollarCard, GoldPriceCard } from '@/features/prices/PriceCards';
import { ContributorList, FixedItemList } from '@/features/manage/lists';
import { MonthForm } from '@/features/month/MonthForm';
import { BalancesForm } from '@/features/setup/BalancesForm';
import { People } from '@/features/setup/People';
import { Assets } from '@/features/wealth/AssetSection';
import { GoldLots } from '@/features/wealth/GoldSection';
import { Jamiyas } from '@/features/wealth/JamiyaSection';
import { recordsOpeningMonth } from '@/features/wealth/openingMonth';
import { WorthCard } from '@/features/wealth/WorthCard';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { useBootstrap, useSetup, useWealth } from '@/lib/data';
import { fullDate, monthName } from '@/lib/dates';
import { useSummary } from '@/lib/summary';
import type { Bootstrap, Month, Setup, Wealth } from '@/lib/types';

const STEPS = [
  'date',
  'wallets',
  'dollars',
  'gold',
  'project',
  'jamiya',
  'people',
  'assets',
  'contributors',
  'fixed',
  'review',
] as const;
type Step = (typeof STEPS)[number];

function useEverything() {
  const months = useQuery({
    queryKey: ['months'],
    queryFn: async () => (await http.get<{ data: Month[] }>('/months')).data.data,
  });
  const queries = [useSetup(), useBootstrap(), useWealth(), months] as const;
  const [setup, data, wealth] = queries;
  const failed = queries.find((q) => q.isLoadingError);
  return {
    failed,
    all:
      setup.data && data.data && wealth.data && months.data
        ? { setup: setup.data, data: data.data, wealth: wealth.data, months: months.data }
        : null,
  };
}

interface Everything {
  setup: Setup;
  data: Bootstrap;
  wealth: Wealth;
  months: Month[];
}

const accountsOf = (step: Step, { accounts }: Bootstrap) =>
  accounts.filter((a) => {
    if (a.archived) return false;
    if (step === 'wallets')
      return a.currency === 'EGP' && ['wallet', 'savings', 'house'].includes(a.kind);
    if (step === 'dollars')
      return a.currency === 'USD' && (a.kind === 'wallet' || a.kind === 'savings');
    if (step === 'project') return a.kind === 'project' || a.kind === 'profit_due';
    return a.kind === 'person';
  });

function isFilled(step: Step, { setup, data, wealth, months }: Everything): boolean {
  switch (step) {
    case 'date':
      return months.length > 0;
    case 'gold':
      return wealth.gold.lots.length > 0;
    case 'jamiya':
      return wealth.jamiyas.length > 0;
    case 'assets':
      return wealth.assets.length > 0;
    case 'contributors':
      return data.contributors.length > 0;
    case 'fixed':
      return data.fixed_items.length > 0;
    case 'review':
      return setup.done;
    default:
      return accountsOf(step, data).some((a) => setup.balances[a.id]);
  }
}

export function SetupPage() {
  const { all, failed } = useEverything();
  if (failed) return <Failed error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!all) return <Loading />;

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">
        {all.setup.done ? ar.setup.finishedHint : ar.setup.intro}
      </p>
      <ol className="divide-y overflow-hidden rounded-xl border bg-card">
        {STEPS.map((step, i) => (
          <li key={step}>
            <Link
              to={`/setup/${step}`}
              className="flex min-h-14 items-center gap-3 px-4 font-bold hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              {isFilled(step, all) ? (
                <CircleCheckBig className="size-6 text-primary" />
              ) : (
                <span className="flex size-6 items-center justify-center rounded-full border text-sm text-muted-foreground">
                  {i + 1}
                </span>
              )}
              <span className="flex-1">{ar.setup.steps[step]}</span>
              <ChevronLeft className="size-5 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

function DateStep({ setup, months, onSaved }: Everything & { onSaved: () => void }) {
  const { act, busy, errors } = useAct();
  const [date, setDate] = useState(setup.opening_date);

  return (
    <div className="space-y-4">
      <Card className="space-y-2">
        <h3 className="font-bold">{ar.setup.firstMonth}</h3>
        {months.length > 0 ? (
          <Link to="/settings/months" className="flex min-h-11 items-center justify-between">
            <span className="font-semibold">{months.at(-1)!.label}</span>
            <span className="text-muted-foreground">{fullDate(months.at(-1)!.start_date)}</span>
          </Link>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{ar.setup.monthHint}</p>
            <MonthForm date={setup.opening_date} action={ar.common.save} />
          </>
        )}
      </Card>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void act(() => http.put('/setup', { opening_date: date })).then(
            (saved) => saved && onSaved(),
          );
        }}
      >
        <Field id="opening-date" label={ar.setup.steps.date} error={errors.opening_date?.[0]}>
          <DateInput id="opening-date" value={date} onChange={setDate} />
          <p className="text-sm text-muted-foreground">{ar.setup.dateHint}</p>
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {ar.setup.next}
        </Button>
      </form>
    </div>
  );
}

function ReviewStep({ setup }: { setup: Setup }) {
  const navigate = useNavigate();
  const summary = useSummary();
  const { act, busy } = useAct();

  if (summary.isPending) return <Loading />;
  if (summary.isLoadingError)
    return <Failed error={summary.error} onRetry={() => void summary.refetch()} />;

  return (
    <div className="space-y-4">
      <WorthCard worth={summary.data.net_worth} />
      <p className="text-muted-foreground">
        {setup.done ? ar.setup.finishedHint : ar.setup.reviewHint}
      </p>
      {!setup.done && (
        <Button
          size="lg"
          className="w-full"
          disabled={busy}
          onClick={() =>
            void act(() => http.put('/setup', { done: true })).then((saved) => {
              if (!saved) return;
              toast.success(ar.setup.finished);
              navigate('/');
            })
          }
        >
          {ar.setup.finish}
        </Button>
      )}
    </div>
  );
}

export function SetupStepPage() {
  const step = useParams().step as Step;
  const navigate = useNavigate();
  const { all, failed } = useEverything();
  const index = STEPS.indexOf(step);

  if (index < 0) return <Navigate to="/setup" replace />;
  if (failed) return <Failed error={failed.error} onRetry={() => void failed.refetch()} />;
  if (!all) return <Loading />;

  const { setup, data, wealth } = all;
  const go = (to: number) => {
    const next = STEPS[to];
    navigate(next ? `/setup/${next}` : '/setup');
    window.scrollTo(0, 0);
  };
  const next = () => go(index + 1);
  const accounts = accountsOf(step, data);
  // These save on their own button; the others save item by item and only need a way on.
  const savesItself = ['date', 'wallets', 'dollars', 'project'].includes(step);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted-foreground">
          {ar.setup.step} {index + 1} {ar.house.of} {STEPS.length}
        </p>
        <h2 className="text-lg font-extrabold">{ar.setup.steps[step]}</h2>
      </div>

      {step === 'date' && <DateStep {...all} onSaved={next} />}
      {step === 'wallets' && (
        <>
          <p className="text-muted-foreground">{ar.setup.walletsHint}</p>
          <BalancesForm key={step} accounts={accounts} setup={setup} onSaved={next} />
        </>
      )}
      {step === 'dollars' && (
        <>
          <DollarCard />
          <BalancesForm key={step} accounts={accounts} setup={setup} onSaved={next} />
        </>
      )}
      {step === 'gold' && (
        <>
          <GoldPriceCard />
          <GoldLots lots={wealth.gold.lots} accounts={data.accounts} owned />
        </>
      )}
      {step === 'project' && (
        <>
          <p className="text-muted-foreground">{ar.setup.projectHint}</p>
          <BalancesForm
            key={step}
            accounts={accounts}
            setup={setup}
            labels={Object.fromEntries(
              accounts.map((a) => [
                a.id,
                a.kind === 'project' ? ar.setup.stake : ar.setup.profitDue,
              ]),
            )}
            hints={Object.fromEntries(
              accounts
                .filter((a) => a.kind === 'profit_due')
                .map((a) => [
                  a.id,
                  (recordsOpeningMonth(setup.opening_date)
                    ? ar.setup.monthRecorded
                    : ar.setup.profitNotRecorded)(monthName(setup.opening_date)),
                ]),
            )}
            withRate
            onSaved={next}
          />
        </>
      )}
      {step === 'jamiya' && <Jamiyas jamiyas={wealth.jamiyas} accounts={data.accounts} />}
      {step === 'people' && (
        <>
          <p className="text-muted-foreground">{ar.setup.peopleHint}</p>
          <People accounts={data.accounts} setup={setup} />
        </>
      )}
      {step === 'assets' && <Assets assets={wealth.assets} />}
      {step === 'contributors' && (
        <>
          <BudgetCard />
          <ContributorList data={data} />
        </>
      )}
      {step === 'fixed' && <FixedItemList data={data} />}
      {step === 'review' && <ReviewStep setup={setup} />}

      <div className="flex gap-2">
        <Button variant="ghost" className="flex-1" onClick={() => go(index - 1)}>
          {ar.setup.back}
        </Button>
        {step !== 'review' && (
          <Button variant={savesItself ? 'ghost' : 'default'} className="flex-1" onClick={next}>
            {savesItself ? ar.setup.skip : ar.common.next}
          </Button>
        )}
      </div>
    </div>
  );
}
