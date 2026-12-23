import { useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Chip } from '@/components/Choice';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import type { OperationInput } from '@/lib/data';
import { today } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';
import type { Account } from '@/lib/types';
import { type Saved, saveOrQueue, useUndo } from '@/lib/offline/save';
import { newUuid } from '@/lib/uuid';

/** Confirms something expected, such as a fixed item or a contribution: only amount, date and wallet can differ. */
export function ConfirmSheet({
  title,
  amount: usual,
  wallets,
  walletId,
  build,
  onClose,
}: {
  title: string;
  amount: string;
  /** Offered when the money leaves one of my wallets. */
  wallets?: Account[];
  walletId?: number | null;
  build: (walletId: number | null) => OperationInput;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const undo = useUndo();
  const [uuid] = useState(newUuid);
  const [amount, setAmount] = useState(formatPlain(usual));
  const [date, setDate] = useState(today());
  const [accountId, setAccountId] = useState(walletId ?? null);
  const ready = isPositive(amount) && (!wallets || accountId !== null);

  const save = async () => {
    let result: Saved | null = null;
    const saved = await act(async () => {
      result = await saveOrQueue({
        ...build(accountId),
        uuid,
        amount: finished(amount),
        date,
      });
      return result;
    });
    if (!saved) return;
    toast.success('queued' in result! ? ar.outbox.kept : ar.common.saved, {
      action: { label: ar.common.undo, onClick: () => void undo(result!) },
    });
    onClose();
  };

  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        <Field id="confirm-amount" label={ar.entry.amount} error={errors.amount?.[0]}>
          <AmountInput id="confirm-amount" big value={amount} onChange={setAmount} />
        </Field>
        {wallets && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-bold">{ar.entry.account}</legend>
            <div className="flex flex-wrap gap-2">
              {wallets.map((a) => (
                <Chip key={a.id} selected={a.id === accountId} onClick={() => setAccountId(a.id)}>
                  {a.name}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}
        <Field id="confirm-date" label={ar.entry.date} error={errors.date?.[0]}>
          <DateInput id="confirm-date" value={date} onChange={setDate} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}
