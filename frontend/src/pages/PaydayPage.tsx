import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Chip } from '@/components/Choice';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { WithData } from '@/components/WithData';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { askingFirst } from '@/lib/data';
import { today } from '@/lib/dates';
import { useDebounced } from '@/lib/debounce';
import { finished, formatPlain, isNegative, isPositive } from '@/lib/money';
import type { Bootstrap } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

interface Defaults {
  salary: string | null;
  contribution: string | null;
  start_month: boolean;
}

function PaydayForm({ data, defaults }: { data: Bootstrap; defaults: Defaults }) {
  const navigate = useNavigate();
  const { act, busy, errors } = useAct();
  const wallets = data.accounts.filter(
    (a) => !a.archived && (a.kind === 'wallet' || a.kind === 'savings') && a.currency === 'EGP',
  );
  const [uuid] = useState(newUuid);
  const [accountId, setAccountId] = useState(
    (wallets.find((a) => a.key === 'drawer') ?? wallets[0])!.id,
  );
  const [amounts, setAmounts] = useState({
    salary: formatPlain(defaults.salary),
    contribution: formatPlain(defaults.contribution),
    savings: '',
    pocket: '',
  });
  const [date, setDate] = useState(today());
  const [startMonth, setStartMonth] = useState(defaults.start_month);
  const wallet = wallets.find((a) => a.id === accountId)!;

  const body = {
    uuid,
    date,
    account_id: accountId,
    start_month: startMonth,
    ...Object.fromEntries(
      Object.entries(amounts).map(([name, value]) => [name, value ? finished(value) : null]),
    ),
  };
  const ready = isPositive(amounts.salary);
  const question = useDebounced(body, 300);
  const preview = useQuery({
    queryKey: ['preview', 'payday', question],
    enabled: ready && !!question.account_id,
    placeholderData: keepPreviousData,
    gcTime: 0,
    queryFn: async () =>
      (
        await http.post<{ data: { account_id: number; after: string }[] }>(
          '/payday/preview',
          question,
        )
      ).data.data,
  });

  const save = async () => {
    const saved = await act(() =>
      askingFirst((accept_negative, accept_second_salary) =>
        http.post('/payday', { ...body, accept_negative, accept_second_salary }),
      ),
    );
    if (!saved) return;
    toast.success(ar.common.saved);
    navigate('/');
  };

  const field = (name: keyof typeof amounts, label: string, big = false) => (
    <Field id={name} label={label} error={errors[name]?.[0]}>
      <AmountInput
        id={name}
        big={big}
        value={amounts[name]}
        onChange={(value) => setAmounts({ ...amounts, [name]: value })}
      />
    </Field>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !busy) void save();
      }}
    >
      {field('salary', ar.payday.salary, true)}
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">{ar.payday.into}</legend>
        <div className="flex flex-wrap gap-2">
          {wallets.map((a) => (
            <Chip key={a.id} selected={a.id === accountId} onClick={() => setAccountId(a.id)}>
              {a.name}
            </Chip>
          ))}
        </div>
      </fieldset>
      {field('contribution', ar.payday.contribution)}
      {wallet.key !== 'savings' && field('savings', ar.payday.savings)}
      {wallet.key !== 'pocket' && field('pocket', ar.payday.pocket)}
      <Field id="date" label={ar.entry.date} error={errors.date?.[0]}>
        <DateInput id="date" value={date} onChange={setDate} />
      </Field>
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={startMonth}
          onChange={(event) => setStartMonth(event.target.checked)}
        />
        {ar.payday.startMonth}
      </label>

      {ready && preview.data && (
        <Card>
          <CardTitle>{ar.payday.after}</CardTitle>
          <dl className="space-y-1.5">
            {preview.data.map((row) => (
              <Row
                key={row.account_id}
                label={data.accounts.find((a) => a.id === row.account_id)?.name}
              >
                <Money value={row.after} className={isNegative(row.after) ? 'text-expense' : ''} />
              </Row>
            ))}
          </dl>
        </Card>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
        {ar.payday.save}
      </Button>
    </form>
  );
}

export function PaydayPage() {
  const defaults = useQuery({
    queryKey: ['payday'],
    gcTime: 0,
    queryFn: async () => (await http.get<{ data: Defaults }>('/payday')).data.data,
  });
  if (defaults.isPending) return <Loading />;
  if (defaults.isLoadingError)
    return <Failed error={defaults.error} onRetry={() => void defaults.refetch()} />;

  return <WithData>{(data) => <PaydayForm data={data} defaults={defaults.data} />}</WithData>;
}
