import { Plus } from 'lucide-react';
import { useState } from 'react';

import { Headline } from '@/components/Headline';
import { TopIcons } from '@/components/layout/AppLayout';
import { Num } from '@/components/Num';
import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { HoldingForm } from '@/features/holdings/HoldingForm';
import { SpentByMonth } from '@/features/holdings/SpentByMonth';
import { Zakat } from '@/features/holdings/Zakat';
import { rowClass } from '@/features/notebook/LineList';
import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { dayName } from '@/lib/dates';
import { formatAmount, formatPlain, isNegative } from '@/lib/money';
import { useOwned, wealth } from '@/lib/notebook';
import type { Holding } from '@/lib/types';

const t = ar.owned;
/** Two of them ask for a visible link. */
const sites: Record<string, string> = {
  'exchangerate-api.com': 'https://www.exchangerate-api.com',
  'goldprice.dev': 'https://goldprice.dev',
  'gold-api.com': 'https://gold-api.com',
  'currency-api': 'https://github.com/fawazahmed0/exchange-api',
};

/** The order after moving one of them, as a save. */
function mover(holdings: Holding[], index: number) {
  return (by: -1 | 1) => {
    const ids = holdings.map((holding) => holding.id);
    const [from, to] = [ids[index], ids[index + by]];
    if (from === undefined || to === undefined) return undefined;
    ids[index] = to;
    ids[index + by] = from;
    return () => http.put('/holdings/order', { ids });
  };
}

function Details({ type, quantity, karat, price, updated_on }: Holding) {
  return (
    <span className="block text-sm text-muted-foreground">
      {type !== 'amount' && (
        <span className="block">
          <bdi dir="ltr">
            {type === 'gold' ? formatPlain(quantity) : formatAmount(quantity.slice(0, -1))}
          </bdi>{' '}
          {t.unit[type]}
          {karat && ` ${t.karat} ${karat}`} ×{' '}
          {price ? <bdi dir="ltr">{formatAmount(price.rate)}</bdi> : t.noPrice}
        </span>
      )}
      {t.updated}: {dayName(updated_on)}
    </span>
  );
}

export function HoldingsPage() {
  const { data, error, refetch } = useOwned();
  const [open, setOpen] = useState<number | 'new' | null>(null);
  const close = () => setOpen(null);

  if (!data)
    return (
      <>
        <TopIcons />
        <Headline title={t.total} value={undefined} size={44} />
        {error ? <Failed error={error} onRetry={() => void refetch()} /> : <Loading />}
      </>
    );

  const sources = new Map(
    data.holdings.flatMap(({ price }) =>
      price && sites[price.source] ? [[price.source, price.on] as const] : [],
    ),
  );
  return (
    <>
      <TopIcons />
      <Headline title={t.total} value={wealth(data).total} size={44}>
        <p className="text-sm text-muted-foreground">{t.hint}</p>
        {data.holdings.some((holding) => holding.value === null) && (
          <p className="text-sm font-semibold text-warning">{t.missing}</p>
        )}
      </Headline>

      <p className={rowClass}>
        <span>
          {t.cash} <span className="text-sm text-muted-foreground">{t.cashHint}</span>
        </span>
        <Num value={data.cash} className={isNegative(data.cash) ? 'text-expense' : ''} />
      </p>
      {data.holdings.map((holding, i) =>
        open === holding.id ? (
          <HoldingForm
            key={holding.id}
            holding={holding}
            onMove={mover(data.holdings, i)}
            onDone={close}
          />
        ) : (
          <button
            key={holding.id}
            type="button"
            onClick={() => setOpen(holding.id)}
            className={`${rowClass} text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {holding.name}
              <Details {...holding} />
            </span>
            {holding.value === null ? '…' : <Num value={holding.value} />}
          </button>
        ),
      )}
      {open === 'new' ? (
        <HoldingForm onDone={close} />
      ) : (
        <Button variant="soft" className="mt-3 w-full" onClick={() => setOpen('new')}>
          <Plus />
          {t.add}
        </Button>
      )}

      <Zakat owned={data} />
      <SpentByMonth spent={data.spent} />

      {sources.size > 0 && (
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {t.credit}{' '}
          {[...sources].map(([source, on], i) => (
            <span key={source}>
              {i > 0 && '، '}
              <a href={sites[source]} target="_blank" rel="noreferrer" className="underline">
                <bdi dir="ltr">{source}</bdi>
              </a>{' '}
              ({dayName(on)})
            </span>
          ))}
        </p>
      )}
    </>
  );
}
