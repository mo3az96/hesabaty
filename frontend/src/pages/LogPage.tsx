import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { House, ReceiptText, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { AmountInput } from '@/components/AmountInput';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Empty, Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { WithData } from '@/components/WithData';
import { describe } from '@/features/operations/describe';
import { OperationSheet } from '@/features/operations/OperationSheet';
import { selectClass } from '@/components/ui/select';
import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { dayName } from '@/lib/dates';
import { finished, isPositive } from '@/lib/money';
import type { Bootstrap, Operation } from '@/lib/types';
import { cn } from '@/lib/utils';

interface Page {
  data: Operation[];
  meta: { current_page: number; last_page: number; total: number };
  totals: Record<'personal' | 'household', Record<'income' | 'expense', string>>;
}

const FILTERS = [
  'group',
  'scope',
  'category_id',
  'person_id',
  'account_id',
  'from',
  'to',
  'min',
  'max',
] as const;
type Filters = Partial<Record<(typeof FILTERS)[number], string>>;

function FilterSheet({
  data,
  value,
  onApply,
  onClose,
}: {
  data: Bootstrap;
  value: Filters;
  onApply: (filters: Filters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const set = (name: keyof Filters) => (next: string) => setDraft({ ...draft, [name]: next });
  const select = (name: keyof Filters, label: string, options: [string | number, string][]) => (
    <Field id={name} label={label}>
      <select
        id={name}
        className={selectClass}
        value={draft[name] ?? ''}
        onChange={(event) => set(name)(event.target.value)}
      >
        <option value="">{ar.common.all}</option>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <Sheet title={ar.log.filters} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          onApply(draft);
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          {select('group', ar.log.group, Object.entries(ar.log.groups))}
          {select('scope', ar.log.scope, [
            ['personal', ar.entry.personal],
            ['household', ar.entry.household],
          ])}
          {select('category_id', ar.entry.category, [
            ['none', ar.log.uncategorised],
            ...data.categories.map((c): [number, string] => [c.id, c.name]),
          ])}
          {select(
            'account_id',
            ar.log.account,
            data.accounts.map((a) => [a.id, a.name]),
          )}
        </div>
        {data.people.length > 0 &&
          select(
            'person_id',
            ar.log.person,
            data.people.map((p) => [p.id, p.name]),
          )}
        <div className="grid grid-cols-2 gap-3">
          <Field id="from" label={ar.log.from}>
            <Input
              id="from"
              type="date"
              className="px-2"
              value={draft.from ?? ''}
              onChange={(event) => set('from')(event.target.value)}
            />
          </Field>
          <Field id="to" label={ar.log.to}>
            <Input
              id="to"
              type="date"
              className="px-2"
              value={draft.to ?? ''}
              onChange={(event) => set('to')(event.target.value)}
            />
          </Field>
          <Field id="min" label={ar.log.min}>
            <AmountInput id="min" value={draft.min ?? ''} onChange={set('min')} />
          </Field>
          <Field id="max" label={ar.log.max}>
            <AmountInput id="max" value={draft.max ?? ''} onChange={set('max')} />
          </Field>
        </div>
        <Button type="submit" size="lg" className="w-full">
          {ar.log.show}
        </Button>
      </form>
    </Sheet>
  );
}

function Row({
  operation,
  data,
  onOpen,
}: {
  operation: Operation;
  data: Bootstrap;
  onOpen: () => void;
}) {
  const view = describe(operation, data);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-bold">
          {view.household && (
            <House
              aria-label={ar.entry.household}
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
          <span className="truncate">{view.title}</span>
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {view.details.join('، ')}
        </span>
      </span>
      <Money
        value={view.direction === 'expense' ? `-${view.amount}` : view.amount}
        currency={view.currency}
        className={cn(
          view.direction === 'expense' && 'text-expense',
          view.direction === 'income' && 'text-income',
          !view.direction && 'text-muted-foreground',
        )}
      />
    </button>
  );
}

function Log({ data }: { data: Bootstrap }) {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const [filtering, setFiltering] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);

  // Typing settles into the address, so that coming back from an edit finds the same results.
  useEffect(() => {
    const timer = setTimeout(() => {
      if ((params.get('q') ?? '') === text.trim()) return;
      const next = new URLSearchParams(params);
      if (text.trim()) next.set('q', text.trim());
      else next.delete('q');
      setParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [text, params, setParams]);

  const query = Object.fromEntries(params);
  const filters = Object.fromEntries(FILTERS.flatMap((f) => (query[f] ? [[f, query[f]]] : [])));
  const active = Object.keys(filters).length;

  const log = useInfiniteQuery({
    queryKey: ['operations', query],
    initialPageParam: 1,
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam }) =>
      (await http.get<Page>('/operations', { params: { ...query, page: pageParam } })).data,
    getNextPageParam: ({ meta }) =>
      meta.current_page < meta.last_page ? meta.current_page + 1 : undefined,
  });

  const apply = (next: Filters) => {
    const clean = Object.entries(next).flatMap(([k, v]) => (v ? [[k, finished(v)]] : []));
    setParams(
      { ...(text.trim() && { q: text.trim() }), ...Object.fromEntries(clean) },
      { replace: true },
    );
    setFiltering(false);
  };

  // A row added between two page loads can come back twice.
  const rows = [
    ...new Map((log.data?.pages ?? []).flatMap((p) => p.data).map((o) => [o.id, o])).values(),
  ];
  const days = [...new Set(rows.map((o) => o.date))];
  const totals = log.data?.pages.at(-1)?.totals;
  const open = rows.find((o) => o.id === openId);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          type="search"
          aria-label={ar.log.search}
          placeholder={ar.log.search}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          variant={active ? 'default' : 'outline'}
          className="h-12 shrink-0"
          aria-label={ar.log.filters}
          onClick={() => setFiltering(true)}
        >
          <SlidersHorizontal />
          {active > 0 && active}
        </Button>
      </div>
      {active > 0 && (
        <Button variant="ghost" onClick={() => apply({})}>
          <X />
          {ar.log.clear}
        </Button>
      )}

      {totals && rows.length > 0 && (
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          {(
            [
              [ar.home.expense, totals.personal.expense, 'text-expense'],
              [ar.home.income, totals.personal.income, 'text-income'],
              [ar.log.houseSpent, totals.household.expense, 'text-expense'],
              [ar.log.houseIncome, totals.household.income, 'text-income'],
            ] as const
          ).map(
            ([label, value, tone]) =>
              isPositive(value) && (
                <div key={label} className="flex items-baseline gap-2">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd>
                    <Money value={value} className={tone} />
                  </dd>
                </div>
              ),
          )}
        </dl>
      )}
      {filters.category_id === 'none' && rows.length > 0 && (
        <Link
          to="/uncategorised"
          className="flex h-11 items-center justify-center rounded-lg bg-accent font-bold text-accent-foreground"
        >
          {ar.manage.choose}
        </Link>
      )}

      {log.isPending ? (
        <Loading />
      ) : log.isError ? (
        <Failed error={log.error} onRetry={() => void log.refetch()} />
      ) : rows.length === 0 ? (
        active || query.q ? (
          <Empty icon={SearchX} text={ar.log.noResults} />
        ) : (
          <Empty icon={ReceiptText} text={ar.log.empty} />
        )
      ) : (
        days.map((day) => (
          <section key={day}>
            <h2 className="mb-1.5 text-sm font-bold text-muted-foreground">{dayName(day)}</h2>
            <div className="divide-y overflow-hidden rounded-xl border bg-card">
              {rows
                .filter((o) => o.date === day)
                .map((o) => (
                  <Row key={o.id} operation={o} data={data} onOpen={() => setOpenId(o.id)} />
                ))}
            </div>
          </section>
        ))
      )}
      {log.hasNextPage && (
        <Button
          variant="soft"
          className="w-full"
          disabled={log.isFetchingNextPage}
          onClick={() => void log.fetchNextPage()}
        >
          {ar.common.more}
        </Button>
      )}

      {filtering && (
        <FilterSheet
          data={data}
          value={filters}
          onApply={apply}
          onClose={() => setFiltering(false)}
        />
      )}
      {open && <OperationSheet operation={open} data={data} onClose={() => setOpenId(null)} />}
    </div>
  );
}

export function LogPage() {
  return <WithData>{(data) => <Log data={data} />}</WithData>;
}
