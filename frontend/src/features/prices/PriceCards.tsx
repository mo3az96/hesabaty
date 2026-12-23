import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';

import { AmountInput } from '@/components/AmountInput';
import { Segmented } from '@/components/Choice';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { usePrices } from '@/lib/data';
import { dayName } from '@/lib/dates';
import { finished, formatPlain, isNegative, isPositive, shortPrice } from '@/lib/money';
import type { PriceInfo, PriceKind, Prices } from '@/lib/types';

const when = (at: string) => `${dayName(at.slice(0, 10))} ${at.slice(11, 16)}`;

/** The price now, where it comes from, and anything about it that needs me. */
function PriceCard({
  title,
  kind,
  info,
  extra,
  children,
}: {
  title: string;
  kind: PriceKind;
  info: PriceInfo;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const { act, busy } = useAct();
  const { value, at, pending } = info;

  return (
    <Card className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <CardTitle className="mb-0">{title}</CardTitle>
        <span className="text-sm font-semibold text-muted-foreground">
          {info.fixed ? ar.prices.fixed : ar.prices.automatic}
        </span>
      </div>
      {value ? (
        <div>
          <Money value={shortPrice(value)} className="text-2xl" />
          {extra}
          {at && (
            <p className="text-sm text-muted-foreground">
              {ar.prices.updated}: {when(at)}
            </p>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground">{ar.prices.none}</p>
      )}
      {info.stale && <p className="font-semibold text-warning">{ar.prices.stale}</p>}
      {pending && (
        <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
          <p className="font-semibold">
            {ar.prices.jump} <Money value={shortPrice(pending.value)} />
          </p>
          <Button
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={() => void act(() => http.post('/prices/confirm', { kind }))}
          >
            {ar.prices.accept}
          </Button>
        </div>
      )}
      {children}
      {info.fixed && (
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => void act(() => http.post('/prices/automatic', { kind }))}
        >
          {ar.prices.backToAutomatic}
        </Button>
      )}
      {info.history.length > 1 && (
        <details>
          <summary className="flex h-11 cursor-pointer items-center font-bold text-muted-foreground">
            {ar.prices.history}
          </summary>
          <ul className="max-h-72 divide-y overflow-y-auto">
            {info.history.map((day) => (
              <li key={day.date} className="flex justify-between py-2">
                {dayName(day.date)}
                <Money value={shortPrice(day.value)} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

function PriceForm({
  id,
  label,
  hint,
  body,
  placeholder,
}: {
  id: string;
  label: string;
  hint?: string;
  body: Record<string, unknown>;
  placeholder?: string;
}) {
  const { act, busy, errors } = useAct();
  const [value, setValue] = useState('');

  const save = async () => {
    if (!(await act(() => http.post('/prices', { ...body, value: finished(value) })))) return;
    setValue('');
    toast.success(ar.common.saved);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (isPositive(value) && !busy) void save();
      }}
    >
      <Field id={id} label={label} error={errors.value?.[0]}>
        <div className="flex gap-2">
          <AmountInput
            id={id}
            places={4}
            value={value}
            onChange={setValue}
            placeholder={placeholder}
          />
          <Button type="submit" className="h-12" disabled={!isPositive(value) || busy}>
            {ar.common.save}
          </Button>
        </div>
      </Field>
      {hint && <p className="mt-1.5 text-sm text-muted-foreground">{hint}</p>}
    </form>
  );
}

function WithPrices({ children }: { children: (prices: Prices) => ReactNode }) {
  const { data, error, refetch } = usePrices();
  if (data) return children(data);
  return error ? <Failed error={error} onRetry={() => void refetch()} /> : <Loading />;
}

export function DollarCard() {
  return (
    <WithPrices>
      {({ usd }) => (
        <PriceCard title={ar.prices.dollar} kind="usd_egp" info={usd}>
          <PriceForm
            id="usd"
            label={ar.prices.fixAt}
            body={{ kind: 'usd_egp' }}
            placeholder={usd.value ? shortPrice(usd.value) : undefined}
          />
        </PriceCard>
      )}
    </WithPrices>
  );
}

export function GoldPriceCard() {
  const [karat, setKarat] = useState<'21' | '24'>('21');
  const [mode, setMode] = useState<'shop' | 'fixed'>();

  return (
    <WithPrices>
      {({ gold }) => {
        const chosen = mode ?? (gold.fixed ? 'fixed' : 'shop');
        return (
          <PriceCard
            title={`${ar.prices.gold}، ${ar.gold.karat} 24`}
            kind="gold_24k"
            info={gold}
            extra={
              <>
                <p>
                  {ar.gold.karat} 21: {gold.value_21 && <Money value={gold.value_21} />}
                </p>
                {!gold.fixed &&
                  (gold.gap ? (
                    <p className="text-sm text-muted-foreground">
                      {ar.prices.gap}{' '}
                      {isNegative(gold.gap.percent) ? ar.prices.below : ar.prices.above}{' '}
                      {formatPlain(shortPrice(gold.gap.percent.replace('-', ''))) || '0'}%.{' '}
                      {ar.prices.gapAt}: {dayName(gold.gap.at.slice(0, 10))}
                    </p>
                  ) : (
                    <p className="font-semibold text-warning">{ar.prices.gapNone}</p>
                  ))}
              </>
            }
          >
            <div className="space-y-3">
              <Segmented
                label={ar.prices.mode}
                options={[
                  ['shop', ar.prices.automatic],
                  ['fixed', ar.prices.fixed],
                ]}
                value={chosen}
                onChange={setMode}
              />
              <Segmented
                label={ar.gold.karat}
                options={[
                  ['21', `${ar.gold.karat} 21`],
                  ['24', `${ar.gold.karat} 24`],
                ]}
                value={karat}
                onChange={setKarat}
              />
              <PriceForm
                id="gold-price"
                label={chosen === 'shop' ? ar.prices.shop : ar.prices.fixGold}
                hint={chosen === 'shop' ? ar.prices.shopHint : undefined}
                body={{ kind: 'gold_24k', karat: Number(karat), fixed: chosen === 'fixed' }}
              />
            </div>
          </PriceCard>
        );
      }}
    </WithPrices>
  );
}
