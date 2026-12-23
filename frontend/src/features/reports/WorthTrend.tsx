import { useQuery } from '@tanstack/react-query';
import { type PointerEvent, useState } from 'react';

import { Numbers, Plot } from '@/components/charts/Plot';
import { nearest, ticks } from '@/components/charts/scale';
import { Money } from '@/components/Money';
import { Failed, Loading } from '@/components/States';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { dayName } from '@/lib/dates';
import { isNegative, isPositive, subtract } from '@/lib/money';
import type { WorthPoint } from '@/lib/types';

function Chart({ points }: { points: WorthPoint[] }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const index = chosen ?? points.length - 1;
  const shown = points[index]!;
  const values = points.map((p) => Number(p.total));
  const steps = ticks(Math.min(...values), Math.max(...values));
  const [low, high] = [steps[0]!, steps.at(-1)!];
  const y = (value: number) => (value - low) / (high - low);
  const days = points.map((p) => Date.parse(p.date));
  // 0 is the oldest day, at the right edge.
  const places = days.map((day) => (day - days[0]!) / (days.at(-1)! - days[0]! || 1));
  const path = places.map((x, i) => `${(1 - x) * 100},${(1 - y(values[i]!)) * 100}`);
  const change = subtract(shown.total, points[0]!.total);

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setChosen(nearest(places, (box.right - event.clientX) / box.width));
  };

  return (
    <Card>
      <CardTitle>{ar.reports.worth}</CardTitle>
      <p className="text-sm text-muted-foreground">{dayName(shown.date)}</p>
      <Money value={shown.total} className="text-2xl" />
      {index > 0 && (isPositive(change) || isNegative(change)) && (
        <p className="text-sm text-muted-foreground">
          {isNegative(change) ? ar.reports.less : ar.reports.more}{' '}
          <Money value={change.replace('-', '')} /> {ar.reports.since} {dayName(points[0]!.date)}
        </p>
      )}
      {!shown.complete && (
        <p className="text-sm font-semibold text-warning">{ar.home.missingPrices}</p>
      )}
      {points.length < 2 ? (
        <p className="mt-3 text-sm text-muted-foreground">{ar.reports.worthHint}</p>
      ) : (
        <>
          <Plot steps={steps} y={y}>
            <div
              className="absolute inset-0 touch-pan-y"
              onPointerDown={follow}
              onPointerMove={follow}
              onPointerLeave={() => setChosen(null)}
            >
              <svg
                aria-hidden
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="size-full overflow-visible"
              >
                <polygon
                  points={`100,100 ${path.join(' ')} 0,100`}
                  className="fill-chart-1 opacity-10"
                />
                <polyline
                  points={path.join(' ')}
                  fill="none"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-chart-1"
                />
              </svg>
              <span
                className="absolute inset-y-0 w-px bg-muted-foreground/40"
                style={{ insetInlineStart: `${places[index]! * 100}%` }}
              />
              <span
                className="absolute size-3 translate-x-1/2 translate-y-1/2 rounded-full bg-chart-1 ring-2 ring-card"
                style={{
                  insetInlineStart: `${places[index]! * 100}%`,
                  bottom: `${y(values[index]!) * 100}%`,
                }}
              />
            </div>
          </Plot>
          <div aria-hidden className="mt-1 flex gap-2 text-xs text-muted-foreground">
            <div className="flex flex-1 justify-between">
              <span>{dayName(points[0]!.date)}</span>
              <span>{dayName(points.at(-1)!.date)}</span>
            </div>
            <span className="w-12 shrink-0" />
          </div>
          <Numbers
            head={[ar.entry.date, ar.reports.worth]}
            rows={points
              .map((p) => [dayName(p.date), <Money key="total" value={p.total} />])
              .reverse()}
          />
        </>
      )}
    </Card>
  );
}

export function WorthTrend() {
  const worth = useQuery({
    queryKey: ['reports', 'worth'],
    queryFn: async () => (await http.get<{ data: WorthPoint[] }>('/reports/worth')).data.data,
  });
  if (worth.isPending) return <Loading />;
  if (worth.isLoadingError)
    return <Failed error={worth.error} onRetry={() => void worth.refetch()} />;
  return <Chart points={worth.data} />;
}
