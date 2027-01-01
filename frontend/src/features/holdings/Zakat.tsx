import { Num } from '@/components/Num';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { wealth } from '@/lib/notebook';
import type { Owned } from '@/lib/types';

import { Fold } from './Fold';

const t = ar.zakat;

export function Zakat({ owned }: { owned: Owned }) {
  const { act, busy } = useAct();
  const { counted, reached, zakat } = wealth(owned);
  const items = [
    {
      key: 'cash',
      name: ar.owned.cash,
      value: owned.cash,
      checked: owned.cash_counts,
      change: (counts: boolean) => http.put('/holdings/cash', { counts }),
    },
    ...owned.holdings.map(({ id, name, value, counts_for_zakat }) => ({
      key: String(id),
      name,
      value,
      checked: counts_for_zakat,
      change: (counts: boolean) => http.put(`/holdings/${id}`, { counts_for_zakat: counts }),
    })),
  ];

  return (
    <Fold title={t.title}>
      <p className="text-sm text-muted-foreground">{t.hint}</p>
      {items.map(({ key, name, value, checked, change }) => (
        <label key={key} className="flex min-h-11 items-center gap-2.5">
          <input
            type="checkbox"
            className="size-[22px] shrink-0 accent-primary"
            checked={checked}
            disabled={busy}
            onChange={(event) => {
              const counts = event.target.checked;
              void act(() => change(counts));
            }}
          />
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
          {value === null ? '…' : <Num value={value} />}
        </label>
      ))}
      <dl className="mt-2 space-y-1 border-t pt-2.5">
        <div className="flex justify-between gap-3">
          <dt>{t.counted}</dt>
          <dd>
            <Num value={counted} />
          </dd>
        </div>
        {owned.nisab && (
          <div className="flex justify-between gap-3">
            <dt>{t.nisab}</dt>
            <dd>
              <Num value={owned.nisab} />
            </dd>
          </div>
        )}
        {zakat && (
          <div className="flex items-baseline justify-between gap-3 font-bold">
            <dt>{t.due}</dt>
            <dd>
              <Num value={zakat} className="text-2xl" />
            </dd>
          </div>
        )}
      </dl>
      {!reached && <p className="mt-1 font-bold">{owned.nisab ? t.below : t.noPrice}</p>}
    </Fold>
  );
}
