import { useState } from 'react';

import { Numbers, Plot } from '@/components/charts/Plot';
import { ticks } from '@/components/charts/scale';
import { Money } from '@/components/Money';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import type { MonthReport } from '@/lib/types';
import { cn } from '@/lib/utils';

const SERIES = [
  { key: 'income', label: ar.home.income, color: 'bg-chart-1' },
  { key: 'expense', label: ar.home.expense, color: 'bg-chart-2' },
] as const;

/** Income beside spending, month by month. Time runs from right to left, like the text. */
export function TrendChart({ trend }: { trend: MonthReport['trend'] }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const shown = trend.find((m) => m.id === chosen) ?? trend.at(-1)!;
  const steps = ticks(0, Math.max(...trend.flatMap((m) => [Number(m.income), Number(m.expense)])));
  const y = (value: number) => value / steps.at(-1)!;

  return (
    <Card>
      <CardTitle>{ar.reports.trend}</CardTitle>
      <p className="font-bold">{shown.label}</p>
      <dl className="flex flex-wrap gap-x-6">
        {SERIES.map(({ key, label, color }) => (
          <div key={key} className="flex items-center gap-2">
            <span aria-hidden className={cn('size-3 rounded-sm', color)} />
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd>
              <Money value={shown[key]} />
            </dd>
          </div>
        ))}
      </dl>
      <Plot steps={steps} y={y}>
        <div className="absolute inset-0 flex">
          {trend.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-label={m.label}
              aria-pressed={m.id === shown.id}
              onClick={() => setChosen(m.id)}
              onPointerEnter={(event) => event.pointerType === 'mouse' && setChosen(m.id)}
              className={cn(
                'flex h-full flex-1 items-end justify-center gap-0.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                m.id === shown.id && 'bg-foreground/5',
              )}
            >
              {SERIES.map(({ key, color }) => (
                <span
                  key={key}
                  className={cn('w-3 rounded-t', color, Number(m[key]) > 0 && 'min-h-0.5')}
                  style={{ height: `${y(Number(m[key])) * 100}%` }}
                />
              ))}
            </button>
          ))}
        </div>
      </Plot>
      <div aria-hidden className="mt-1 flex gap-2 text-xs text-muted-foreground">
        <div className="flex min-w-0 flex-1">
          {trend.map((m) => (
            <span key={m.id} className="flex w-0 flex-1 justify-center whitespace-nowrap">
              {m.label.split(' ')[0]}
            </span>
          ))}
        </div>
        <span className="w-12 shrink-0" />
      </div>
      <Numbers
        head={[ar.reports.month, ...SERIES.map((s) => s.label)]}
        rows={trend.map((m) => [
          m.label,
          ...SERIES.map(({ key }) => <Money key={key} value={m[key]} />),
        ])}
      />
    </Card>
  );
}
