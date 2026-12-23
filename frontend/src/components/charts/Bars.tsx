import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { Money } from '@/components/Money';

export interface Bar {
  key: string | number;
  label: string;
  value: string;
  note?: ReactNode;
  to?: string;
}

/** Amounts side by side, each with its number, so the bars only help the eye. */
export function Bars({ bars }: { bars: Bar[] }) {
  const max = Math.max(...bars.map((bar) => Number(bar.value)), 0);

  return (
    <ul className="-mx-2">
      {bars.map((bar) => {
        const body = (
          <>
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-semibold">{bar.label}</span>
              <Money value={bar.value} />
            </span>
            <span aria-hidden className="mt-1 block h-2">
              {Number(bar.value) > 0 && (
                <span
                  className="block h-full min-w-0.5 rounded-e bg-chart-1"
                  style={{ width: `${(Number(bar.value) / max) * 100}%` }}
                />
              )}
            </span>
            {bar.note && <span className="text-sm text-muted-foreground">{bar.note}</span>}
          </>
        );
        return (
          <li key={bar.key}>
            {bar.to ? (
              <Link
                to={bar.to}
                className="block rounded-lg px-2 py-2 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {body}
              </Link>
            ) : (
              <div className="px-2 py-2">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
