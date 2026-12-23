import { useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { finished, formatPlain } from '@/lib/money';
import type { Account, Setup } from '@/lib/types';

/** Opening balances of a few accounts, saved together. An empty box means nothing was there. */
export function BalancesForm({
  accounts,
  setup,
  labels = {},
  hints = {},
  withRate,
  onSaved,
}: {
  accounts: Account[];
  setup: Setup;
  labels?: Record<number, string>;
  hints?: Record<number, string>;
  /** The project step also needs the monthly profit rate. */
  withRate?: boolean;
  onSaved: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [values, setValues] = useState<Record<number, string>>(
    Object.fromEntries(accounts.map((a) => [a.id, formatPlain(setup.balances[a.id])])),
  );
  const [rate, setRate] = useState(formatPlain(setup.profit_rate));

  const save = async () => {
    const saved = await act(() =>
      http.put('/setup', {
        balances: Object.fromEntries(
          Object.entries(values).map(([id, value]) => [id, value ? finished(value) : null]),
        ),
        ...(withRate && { profit_rate: rate ? finished(rate) : null }),
      }),
    );
    if (saved) onSaved();
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) void save();
      }}
    >
      {accounts.map((a) => (
        <Field
          key={a.id}
          id={`balance-${a.id}`}
          label={`${labels[a.id] ?? a.name} (${ar.currency[a.currency]})`}
          error={errors[`balances.${a.id}`]?.[0]}
        >
          <AmountInput
            id={`balance-${a.id}`}
            value={values[a.id] ?? ''}
            onChange={(value) => setValues({ ...values, [a.id]: value })}
          />
          {hints[a.id] && <p className="text-sm text-muted-foreground">{hints[a.id]}</p>}
        </Field>
      ))}
      {withRate && (
        <Field id="profit-rate" label={ar.setup.rate} error={errors.profit_rate?.[0]}>
          <AmountInput id="profit-rate" places={4} value={rate} onChange={setRate} />
        </Field>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {ar.setup.next}
      </Button>
    </form>
  );
}
