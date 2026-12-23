import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarPlus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

import { Bars } from '@/components/charts/Bars';
import { Segmented } from '@/components/Choice';
import { Money } from '@/components/Money';
import { MonthSteps } from '@/components/MonthSteps';
import { Empty, Failed, Loading } from '@/components/States';
import { Card, CardTitle } from '@/components/ui/card';
import { TrendChart } from '@/features/reports/TrendChart';
import { WorthTrend } from '@/features/reports/WorthTrend';
import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { fullDate } from '@/lib/dates';
import { formatAmount, isNegative, isPositive, subtract } from '@/lib/money';
import type { MonthReport } from '@/lib/types';
import { cn } from '@/lib/utils';

type Scope = 'personal' | 'household';
type Tab = Scope | 'worth';

/** "أكتر من يناير بـ 500", or nothing when it is the same. */
function Change({ now, before, label }: { now: string; before: string; label: string }) {
  const change = subtract(now, before);
  if (!isPositive(change) && !isNegative(change)) return <>{`${ar.reports.same} ${label}`}</>;
  return (
    <>
      {isNegative(change) ? ar.reports.lessThan : ar.reports.moreThan} {label} {ar.reports.by}
      {formatAmount(change.replace('-', ''))}
    </>
  );
}

function Totals({ report }: { report: MonthReport }) {
  const { totals, previous } = report;
  return (
    <Card>
      <dl className="space-y-3">
        {(
          [
            ['income', ar.home.income, 'text-income'],
            ['expense', ar.home.expense, 'text-expense'],
            ['left', ar.reports.left, isNegative(totals.left) ? 'text-expense' : ''],
          ] as const
        ).map(([key, label, tone]) => (
          <div key={key} className="flex items-start justify-between gap-3">
            <dt>
              {label}
              {previous && (
                <span className="block text-sm text-muted-foreground">
                  <Change now={totals[key]} before={previous[key]} label={previous.label} />
                </span>
              )}
            </dt>
            <dd>
              <Money value={totals[key]} className={cn('text-xl', tone)} />
            </dd>
          </div>
        ))}
      </dl>
      {previous && !report.month.end_date && (
        <p className="mt-3 text-sm text-muted-foreground">{ar.reports.unfinished}</p>
      )}
    </Card>
  );
}

function FixedShare({ report }: { report: MonthReport }) {
  const parts = [
    [ar.reports.fixed, report.fixed, 'bg-chart-1'],
    [ar.reports.variable, report.variable, 'bg-chart-2'],
  ] as const;
  return (
    <Card>
      <CardTitle>{ar.reports.fixedTitle}</CardTitle>
      <div aria-hidden className="mb-3 flex h-2 gap-0.5">
        {parts.map(
          ([label, value, color]) =>
            isPositive(value) && (
              <span
                key={label}
                className={cn('min-w-1 rounded-full', color)}
                style={{ flexGrow: Number(value), flexBasis: 0 }}
              />
            ),
        )}
      </div>
      <dl className="space-y-1.5">
        {parts.map(([label, value, color]) => (
          <div key={label} className="flex items-center gap-2">
            <span aria-hidden className={cn('size-3 rounded-sm', color)} />
            <dt className="flex-1 text-muted-foreground">{label}</dt>
            <dd>
              <Money value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Weeks({ weeks }: { weeks: MonthReport['weeks'] }) {
  const over = (w: MonthReport['weeks'][number]) =>
    w.budget !== null && isPositive(subtract(w.spent, w.budget));
  return (
    <Card>
      <CardTitle>{ar.reports.weeks}</CardTitle>
      <Bars
        bars={weeks.map((w) => ({
          key: w.start,
          label: `${fullDate(w.start)} - ${fullDate(w.end)}`,
          value: w.spent,
          note: w.budget && (
            <>
              {ar.house.budget} {formatAmount(w.budget)}
              {over(w) && (
                <b className="text-warning">
                  {'، '}
                  {ar.reports.over} {formatAmount(subtract(w.spent, w.budget))}
                </b>
              )}
            </>
          ),
        }))}
      />
    </Card>
  );
}

function Month({ report, scope }: { report: MonthReport; scope: Scope }) {
  const { month, previous } = report;
  const log = (extra: Record<string, string>) =>
    `/log?${new URLSearchParams({
      ...(scope === 'household' && { scope }),
      from: month.start_date,
      ...(month.end_date && { to: month.end_date }),
      ...extra,
    }).toString()}`;
  const categories = (rows: MonthReport['expense_categories']) =>
    rows.map((c) => ({
      key: c.id ?? 'none',
      label: c.name ?? ar.log.uncategorised,
      value: c.amount,
      note: previous && <Change now={c.amount} before={c.previous} label={previous.label} />,
      to: log({ category_id: String(c.id ?? 'none') }),
    }));

  return (
    <>
      <Totals report={report} />
      {report.trend.length > 1 && <TrendChart trend={report.trend} />}
      {report.expense_categories.length > 0 && (
        <Card>
          <CardTitle>{ar.reports.byCategory}</CardTitle>
          <Bars bars={categories(report.expense_categories)} />
        </Card>
      )}
      {report.weeks.length > 0 && <Weeks weeks={report.weeks} />}
      {scope === 'personal' && isPositive(report.totals.expense) && <FixedShare report={report} />}
      {report.descriptions.length > 0 && (
        <Card>
          <CardTitle>{ar.reports.top}</CardTitle>
          <Bars
            bars={report.descriptions.map((d) => ({
              key: d.name,
              label: d.name,
              value: d.amount,
              note: d.times > 1 && `${d.times} ${ar.manage.times}`,
              to: log({ q: d.name }),
            }))}
          />
        </Card>
      )}
      {report.people.length > 0 && (
        <Card>
          <CardTitle>{ar.reports.byPerson}</CardTitle>
          <Bars
            bars={report.people.map((p) => ({
              key: p.id,
              label: p.name,
              value: p.amount,
              to: log({ person_id: String(p.id) }),
            }))}
          />
        </Card>
      )}
      {scope === 'personal' && report.income_categories.length > 0 && (
        <Card>
          <CardTitle>{ar.reports.incomeByCategory}</CardTitle>
          <Bars bars={categories(report.income_categories)} />
        </Card>
      )}
    </>
  );
}

function MonthTab({ scope }: { scope: Scope }) {
  const [params, setParams] = useSearchParams();
  const month = params.get('month');
  const report = useQuery({
    queryKey: ['reports', 'month', scope, month],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (
        await http.get<{ data: MonthReport | null }>('/reports/month', {
          params: { scope, month },
        })
      ).data.data,
  });
  if (report.isPending) return <Loading />;
  if (report.isLoadingError)
    return <Failed error={report.error} onRetry={() => void report.refetch()} />;
  if (!report.data) return <Empty icon={CalendarPlus} text={ar.house.noMonth} />;

  return (
    <div className="space-y-4">
      <MonthSteps
        month={report.data.month}
        onGo={(id) => setParams({ tab: scope, month: String(id) }, { replace: true })}
      />
      <Month report={report.data} scope={scope} />
    </div>
  );
}

export function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab: Tab = asked === 'household' || asked === 'worth' ? asked : 'personal';

  return (
    <div className="space-y-4">
      <Segmented<Tab>
        label={ar.nav.reports}
        options={[
          ['personal', ar.entry.personal],
          ['household', ar.entry.household],
          ['worth', ar.nav.wealth],
        ]}
        value={tab}
        onChange={(next) => {
          const month = params.get('month');
          setParams({ tab: next, ...(month && { month }) }, { replace: true });
        }}
      />
      {tab === 'worth' ? <WorthTrend /> : <MonthTab key={tab} scope={tab} />}
    </div>
  );
}
