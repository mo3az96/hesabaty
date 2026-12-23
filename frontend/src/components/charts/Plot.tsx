import type { ReactNode } from 'react';

import { ar } from '@/i18n/ar';
import { compact } from '@/lib/money';

/** Room for a chart with round amounts beside it. `y` turns an amount into a height from 0 to 1. */
export function Plot({
  steps,
  y,
  children,
}: {
  steps: number[];
  y: (value: number) => number;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-2 pt-2">
      <div className="relative h-40 min-w-0 flex-1">
        {steps.map((step) => (
          <div
            key={step}
            className="absolute inset-x-0 border-t"
            style={{ bottom: `${y(step) * 100}%` }}
          />
        ))}
        {children}
      </div>
      <div
        aria-hidden
        className="relative w-12 shrink-0 text-xs tabular-nums text-muted-foreground"
      >
        {steps.map((step) => (
          <span
            key={step}
            className="absolute end-0 translate-y-1/2 whitespace-nowrap"
            style={{ bottom: `${y(step) * 100}%` }}
          >
            {compact(step)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The same numbers, for whoever would rather read them. */
export function Numbers({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <details className="mt-3">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {ar.reports.numbers}
      </summary>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-muted-foreground">
            {head.map((title, i) => (
              <th key={title} className={`py-1.5 font-semibold ${i ? 'text-end' : 'text-start'}`}>
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className={`py-1.5 ${j ? 'text-end' : 'text-start'}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
