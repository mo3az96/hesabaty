import { useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { Check } from '@/components/Check';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { WalletSelect } from '@/components/WalletSelect';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { saveOperation } from '@/lib/data';
import { today } from '@/lib/dates';
import { finished, formatPlain, isPositive } from '@/lib/money';
import { usualWallet } from '@/lib/wallets';
import type { Account, GoldLot } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

/** A whole piece, or part of its weight. */
export function SellSheet({
  lots,
  accounts,
  onClose,
}: {
  lots: GoldLot[];
  accounts: Account[];
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [uuid] = useState(newUuid);
  const [weights, setWeights] = useState<Record<number, string>>({});
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState(() => usualWallet(accounts));
  const [date, setDate] = useState(today());

  const pieces = lots.flatMap((lot) => lot.pieces).filter((p) => isPositive(p.left));
  const sold = Object.entries(weights);
  const ready =
    isPositive(amount) && sold.length > 0 && sold.every(([, weight]) => isPositive(weight));

  const pick = (id: number, weight: string | null) => {
    const next = { ...weights };
    if (weight === null) delete next[id];
    else next[id] = weight;
    setWeights(next);
  };
  const save = async () => {
    const saved = await act(() =>
      saveOperation({
        uuid,
        type: 'gold_sell',
        amount: finished(amount),
        account_id: walletId,
        date,
        sold: sold.map(([id, weight]) => ({ piece_id: Number(id), weight: finished(weight) })),
      }),
    );
    if (saved) onClose();
  };

  return (
    <Sheet title={ar.gold.sell} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-bold">{ar.gold.whichPieces}</legend>
          {pieces.map((p) => (
            <div key={p.id} className="rounded-lg border px-3 py-1">
              <Check
                label={`${p.description ?? ar.gold.piece} ${formatPlain(p.left)} ${ar.gold.gram}، ${ar.gold.karat} ${p.karat}`}
                checked={p.id in weights}
                onChange={(on) => pick(p.id, on ? formatPlain(p.left) : null)}
              />
              {p.id in weights && (
                <div className="pb-2">
                  <Field id={`sell-${p.id}`} label={ar.gold.weight}>
                    <AmountInput
                      id={`sell-${p.id}`}
                      places={3}
                      value={weights[p.id] ?? ''}
                      onChange={(weight) => pick(p.id, weight)}
                    />
                  </Field>
                </div>
              )}
            </div>
          ))}
          {errors.sold && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {errors.sold[0]}
            </p>
          )}
        </fieldset>
        <Field id="sell-amount" label={ar.gold.soldFor} error={errors.amount?.[0]}>
          <AmountInput id="sell-amount" big value={amount} onChange={setAmount} />
        </Field>
        <Field id="sell-wallet" label={ar.gold.into} error={errors.account_id?.[0]}>
          <WalletSelect
            id="sell-wallet"
            accounts={accounts}
            value={walletId}
            onChange={setWalletId}
          />
        </Field>
        <Field id="sell-date" label={ar.gold.soldOn} error={errors.date?.[0]}>
          <DateInput id="sell-date" value={date} onChange={setDate} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={!ready || busy}>
          {ar.common.save}
        </Button>
      </form>
    </Sheet>
  );
}
