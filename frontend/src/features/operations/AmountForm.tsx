import { useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { askingFirst } from '@/lib/data';
import { finished, formatPlain } from '@/lib/money';
import type { Bootstrap, Operation } from '@/lib/types';

import { describe } from './describe';

/** Corrects an operation that has no form of its own, such as an opening balance or a contribution. */
export function AmountForm({
  data,
  editing,
  onSaved,
}: {
  data: Bootstrap;
  editing: Operation;
  onSaved: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [amount, setAmount] = useState(formatPlain(editing.input.amount));
  const [date, setDate] = useState(editing.date);
  const [note, setNote] = useState(editing.note ?? '');

  const save = async () => {
    const saved = await act(() =>
      askingFirst((accept_negative) =>
        http.put(`/operations/${editing.id}/amount`, {
          amount: finished(amount),
          date,
          note: note.trim() || null,
          version: editing.version,
          accept_negative,
        }),
      ),
    );
    if (!saved) return;
    toast.success(ar.common.saved);
    onSaved();
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (amount && !busy) void save();
      }}
    >
      <h2 className="font-bold">{describe(editing, data).title}</h2>
      <Field id="amount" label={ar.entry.amount} error={errors.amount?.[0]}>
        <AmountInput
          id="amount"
          big
          signed={['opening', 'adjustment', 'write_off'].includes(editing.type)}
          value={amount}
          onChange={setAmount}
        />
      </Field>
      <Field id="date" label={ar.entry.date} error={errors.date?.[0]}>
        <DateInput id="date" value={date} onChange={setDate} />
      </Field>
      <Field id="note" label={ar.entry.note}>
        <Input
          id="note"
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={!amount || busy}>
        {ar.common.save}
      </Button>
    </form>
  );
}
