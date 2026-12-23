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
import type { Instead, OperationInput } from '@/lib/data';
import { today } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';
import type { Account } from '@/lib/types';
import { type Saved, saveOrQueue, useUndo } from '@/lib/offline/save';
import { newUuid } from '@/lib/uuid';

import { PaidFrom } from './PaidFrom';

/** What was typed here, kept while money is moved into the wallet. */
export interface ConfirmDraft {
  uuid: string;
  amount: string;
  date: string;
}

/** Confirms something expected, such as a fixed item or a contribution: only amount, date and wallet can differ. */
export function ConfirmSheet({
  title,
  amount: usual,
  wallets,
  walletId,
  paidFrom,
  draft,
  instead,
  build,
  onClose,
}: {
  title: string;
  amount: string;
  /** Offered when the money leaves one of my wallets. */
  wallets?: Account[];
  walletId?: number | null;
  /** The wallet it always comes out of, only to be shown. */
  paidFrom?: Account;
  draft?: ConfirmDraft;
  instead?: (typed: ConfirmDraft) => Instead;
  build: (walletId: number | null) => OperationInput;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const undo = useUndo();
  const [uuid] = useState(() => draft?.uuid ?? newUuid());
  const [amount, setAmount] = useState(draft?.amount ?? formatPlain(usual));
  const [date, setDate] = useState(draft?.date ?? today());
  const [accountId, setAccountId] = useState(walletId ?? null);
  const ready = isPositive(amount) && (!wallets || accountId !== null);

  const save = async () => {
    let result: Saved | null = null;
    const saved = await act(async () => {
      result = await saveOrQueue(
        { ...build(accountId), uuid, amount: finished(amount), date },
        instead?.({ uuid, amount, date }),
      );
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
        {paidFrom && <PaidFrom account={paidFrom} />}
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
