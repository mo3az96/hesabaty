import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { ItemButton, Nothing } from '@/components/ItemButton';
import { Money } from '@/components/Money';
import { Row } from '@/components/Row';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { selectClass } from '@/components/ui/select';
import { Sheet } from '@/components/ui/sheet';
import { WalletSelect } from '@/components/WalletSelect';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { askingFirst, useDelete } from '@/lib/data';
import { today } from '@/lib/dates';
import { finished, formatPlain, isNegative, isPositive } from '@/lib/money';
import { usualWallet } from '@/lib/wallets';
import type { Account, GoldLot } from '@/lib/types';
import { newUuid } from '@/lib/uuid';

const KARATS = [24, 22, 21, 18, 14];

export function GainRow({ gain }: { gain: string }) {
  const lost = isNegative(gain);
  return (
    <Row label={lost ? ar.gold.loss : ar.gold.gain}>
      <Money value={gain.replace('-', '')} className={lost ? 'text-expense' : 'text-income'} />
    </Row>
  );
}

function LotSheet({
  lot,
  accounts,
  owned,
  onClose,
}: {
  lot?: GoldLot;
  accounts: Account[];
  owned?: boolean;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const remove = useDelete();
  const [uuid] = useState(newUuid);
  const [amount, setAmount] = useState(formatPlain(lot?.cost));
  const [walletId, setWalletId] = useState(() =>
    lot ? lot.account_id : owned ? null : usualWallet(accounts),
  );
  const [date, setDate] = useState(lot?.date ?? today());
  const [place, setPlace] = useState(lot?.storage_place ?? '');
  const [pieces, setPieces] = useState(
    lot?.pieces.map((p) => ({
      karat: p.karat,
      weight: formatPlain(p.weight),
      description: p.description ?? '',
    })) ?? [{ karat: 21, weight: '', description: '' }],
  );
  const change = (index: number, changes: Partial<(typeof pieces)[number]>) =>
    setPieces(pieces.map((p, i) => (i === index ? { ...p, ...changes } : p)));
  const ready = isPositive(amount) && pieces.every((p) => isPositive(p.weight));

  const save = async () => {
    const body = {
      amount: finished(amount),
      account_id: walletId,
      date,
      storage_place: place.trim() || null,
      pieces: pieces.map((p) => ({
        karat: p.karat,
        weight: finished(p.weight),
        description: p.description.trim() || null,
      })),
    };
    const saved = await act(() =>
      askingFirst((accept_negative) =>
        lot
          ? http.put(`/gold/${lot.operation_id}`, {
              ...body,
              version: lot.version,
              accept_negative,
            })
          : http.post('/gold', { ...body, uuid, accept_negative }),
      ),
    );
    if (saved) onClose();
  };

  return (
    <Sheet title={ar.setup.steps.gold} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy) void save();
        }}
      >
        <Field id="gold-cost" label={ar.gold.totalCost} error={errors.amount?.[0]}>
          <AmountInput id="gold-cost" value={amount} onChange={setAmount} />
        </Field>
        {pieces.map((piece, i) => (
          <fieldset key={i} className="space-y-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-bold">
              {ar.gold.piece} {i + 1}
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <Field id={`weight-${i}`} label={ar.gold.weight}>
                <AmountInput
                  id={`weight-${i}`}
                  places={3}
                  value={piece.weight}
                  onChange={(weight) => change(i, { weight })}
                />
              </Field>
              <Field id={`karat-${i}`} label={ar.gold.karat}>
                <select
                  id={`karat-${i}`}
                  className={selectClass}
                  value={piece.karat}
                  onChange={(event) => change(i, { karat: Number(event.target.value) })}
                >
                  {KARATS.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field id={`piece-${i}`} label={ar.gold.pieceName}>
              <Input
                id={`piece-${i}`}
                maxLength={100}
                value={piece.description}
                onChange={(event) => change(i, { description: event.target.value })}
              />
            </Field>
            {pieces.length > 1 && (
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => setPieces(pieces.filter((_, other) => other !== i))}
              >
                {ar.gold.removePiece}
              </Button>
            )}
          </fieldset>
        ))}
        {errors.pieces && (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {errors.pieces[0]}
          </p>
        )}
        <Button
          variant="soft"
          className="w-full"
          onClick={() => setPieces([...pieces, { karat: 21, weight: '', description: '' }])}
        >
          <Plus />
          {ar.gold.addPiece}
        </Button>
        <Field id="gold-wallet" label={ar.gold.paidFrom} error={errors.account_id?.[0]}>
          <WalletSelect
            id="gold-wallet"
            accounts={accounts}
            value={walletId}
            onChange={setWalletId}
            none={ar.gold.before}
          />
        </Field>
        <Field id="gold-date" label={ar.gold.bought} error={errors.date?.[0]}>
          <DateInput id="gold-date" value={date} onChange={setDate} />
        </Field>
        <Field id="gold-place" label={ar.gold.place}>
          <Input
            id="gold-place"
            maxLength={100}
            value={place}
            onChange={(event) => setPlace(event.target.value)}
          />
        </Field>
        {lot?.sold && <p className="font-semibold text-warning">{ar.gold.soldLock}</p>}
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={!ready || busy || lot?.sold}>
            {ar.common.save}
          </Button>
          {lot && (
            <Button
              variant="destructive"
              className="flex-1"
              disabled={busy || lot.sold}
              onClick={() =>
                void remove({ id: lot.operation_id, version: lot.version }).then(
                  (done) => done && onClose(),
                )
              }
            >
              <Trash2 />
              {ar.common.delete}
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  );
}

/** `owned`: what is added here was mine before the app, so no wallet paid for it. */
export function GoldLots({
  lots,
  accounts,
  owned,
}: {
  lots: GoldLot[];
  accounts: Account[];
  owned?: boolean;
}) {
  const [editing, setEditing] = useState<GoldLot | 'new' | null>(null);

  return (
    <div className="space-y-2">
      {lots.length === 0 && <Nothing>{ar.gold.empty}</Nothing>}
      {lots.map((lot) => (
        <ItemButton key={lot.operation_id} onClick={() => setEditing(lot)}>
          <p className="mb-2 font-bold">
            {lot.pieces
              .filter((p) => isPositive(p.left))
              .map(
                (p) =>
                  `${p.description ?? ar.gold.piece} ${formatPlain(p.left)} ${ar.gold.gram} ${ar.gold.karat} ${p.karat}`,
              )
              .join('، ')}
          </p>
          <dl className="space-y-1">
            <Row label={ar.gold.cost}>
              <Money value={lot.cost} />
            </Row>
            {lot.value && lot.gain && (
              <>
                <Row label={ar.gold.value}>
                  <Money value={lot.value} />
                </Row>
                <GainRow gain={lot.gain} />
              </>
            )}
          </dl>
        </ItemButton>
      ))}
      <Button variant="soft" className="w-full" onClick={() => setEditing('new')}>
        <Plus />
        {owned ? ar.gold.add : ar.gold.buy}
      </Button>
      {editing && (
        <LotSheet
          lot={editing === 'new' ? undefined : editing}
          accounts={accounts}
          owned={owned}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
