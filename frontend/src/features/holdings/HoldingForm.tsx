import { ArrowDown, ArrowUp } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { selectClass } from '@/components/ui/select';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { finished, formatPlain, isPositive } from '@/lib/money';
import { tell } from '@/lib/tell';
import type { Holding, HoldingType } from '@/lib/types';

const t = ar.owned;
const KARATS = [24, 22, 21, 18, 14];

/** Adds a thing I own, or changes one where it stands in the list. */
export function HoldingForm({
  holding,
  onMove,
  onDone,
}: {
  holding?: Holding;
  /** Up is -1. Missing where it cannot move. */
  onMove?: (by: -1 | 1) => (() => Promise<unknown>) | undefined;
  onDone: () => void;
}) {
  const { act, busy } = useAct();
  const [name, setName] = useState(holding?.name ?? '');
  const [type, setType] = useState<HoldingType>(holding?.type ?? 'amount');
  const [quantity, setQuantity] = useState(formatPlain(holding?.quantity));
  const [karat, setKarat] = useState(holding?.karat ?? 21);
  const shownRate = formatPlain(holding?.price?.rate);
  const [rate, setRate] = useState(shownRate);
  const nameBox = useRef<HTMLInputElement>(null);
  const quantityBox = useRef<HTMLInputElement>(null);

  // Open on the number, ready to be replaced.
  const editing = !!holding;
  useEffect(() => {
    if (!editing) return;
    quantityBox.current?.focus();
    quantityBox.current?.select();
  }, [editing]);

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return nameBox.current?.focus();
    if (!quantity) return quantityBox.current?.focus();
    const input = {
      name: name.trim(),
      type,
      quantity: finished(quantity),
      ...(type === 'gold' && { karat }),
      // Only a price I changed becomes mine; the others go on by themselves.
      ...(type !== 'amount' && rate !== shownRate && isPositive(rate) && { rate: finished(rate) }),
    };
    void act(() =>
      holding ? http.put(`/holdings/${holding.id}`, input) : http.post('/holdings', input),
    ).then((saved) => saved && onDone());
  };

  const remove = ({ id, ...old }: Holding) =>
    void act(async () => {
      await http.delete(`/holdings/${id}`);
      const undo = () =>
        void act(() =>
          http.post('/holdings', {
            name: old.name,
            type: old.type,
            quantity: formatPlain(old.quantity),
            karat: old.karat,
            counts_for_zakat: old.counts_for_zakat,
            sort: old.sort,
          }),
        );
      tell(`${t.deleted}: ${old.name}`, undo);
    }).then((deleted) => deleted && onDone());

  const priced = type !== 'amount';
  return (
    <form
      onSubmit={save}
      autoComplete="off"
      className="grid grid-cols-2 gap-2.5 border-b py-3"
      noValidate
    >
      <div className={priced ? 'col-span-2' : ''}>
        <Field id="name" label={t.name}>
          <Input
            ref={nameBox}
            id="name"
            autoFocus={!holding}
            placeholder={t.nameHint}
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      </div>
      {!holding && (
        <div className="order-first col-span-2">
          <Segmented
            label={t.type}
            options={Object.entries(t.types) as [HoldingType, string][]}
            value={type}
            onChange={setType}
          />
        </div>
      )}
      <Field id="quantity" label={t.quantity[type]}>
        <AmountInput
          ref={quantityBox}
          id="quantity"
          places={type === 'gold' ? 3 : 2}
          value={quantity}
          onChange={setQuantity}
        />
      </Field>
      {type === 'gold' && (
        <Field id="karat" label={t.karat}>
          <select
            id="karat"
            className={selectClass}
            value={karat}
            onChange={(event) => setKarat(Number(event.target.value))}
          >
            {KARATS.map((one) => (
              <option key={one}>{one}</option>
            ))}
          </select>
        </Field>
      )}
      {holding && type !== 'amount' && (
        <div className={type === 'gold' ? 'col-span-2' : ''}>
          <Field id="rate" label={t.rate[type]}>
            <AmountInput id="rate" value={rate} onChange={setRate} />
          </Field>
        </div>
      )}
      {holding?.price?.fixed && (
        <p className="col-span-2 flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground">
          {t.fixed}
          <Button
            variant="ghost"
            className="-mx-2 px-2 text-primary"
            disabled={busy}
            onClick={() =>
              void act(() => http.post('/prices/automatic', { kind: holding.type })).then(
                (saved) => saved && onDone(),
              )
            }
          >
            {t.automatic}
          </Button>
        </p>
      )}
      <div className="col-span-2 flex gap-2">
        <Button type="submit" className="min-w-0 flex-1" disabled={busy}>
          {ar.common.save}
        </Button>
        {holding && (
          <>
            {(
              [
                [-1, t.up, ArrowUp],
                [1, t.down, ArrowDown],
              ] as const
            ).map(([by, label, Icon]) => {
              const move = onMove?.(by);
              return (
                <Button
                  key={by}
                  variant="soft"
                  size="icon"
                  className="shrink-0"
                  aria-label={label}
                  disabled={busy || !move}
                  onClick={() => move && void act(move)}
                >
                  <Icon />
                </Button>
              );
            })}
            <Button variant="destructive" disabled={busy} onClick={() => remove(holding)}>
              {ar.common.delete}
            </Button>
          </>
        )}
        <Button variant="ghost" className="px-2" onClick={onDone}>
          {ar.common.cancel}
        </Button>
      </div>
    </form>
  );
}
