import { useState } from 'react';

import { Segmented } from '@/components/Choice';
import { Num } from '@/components/Num';
import { ar } from '@/i18n/ar';
import { addMonths, monthName, monthOf, today } from '@/lib/dates';
import { ledgers } from '@/lib/notebook';
import type { Ledger, Owned } from '@/lib/types';

import { Fold } from './Fold';

/** From this month back to the first with any spending, the empty ones in between too. */
function monthsOf(spent: Record<string, string>): string[] {
  const first = Object.keys(spent).sort()[0];
  const months = [];
  for (let month = monthOf(today()); first && month >= first; month = addMonths(month, -1))
    months.push(month);
  return months;
}

export function SpentByMonth({ spent }: { spent: Owned['spent'] }) {
  const [ledger, setLedger] = useState<Ledger>('me');
  const months = monthsOf(spent[ledger]);
  // Only for the length of the bars.
  const size = (month: string) => Number(spent[ledger][month] ?? 0);
  const longest = Math.max(...months.map(size), 1);

  return (
    <Fold title={ar.months.title}>
      <Segmented
        label={ar.notebook.ledger}
        options={ledgers.map((one) => [one, ar.notebook.ledgers[one]] as const)}
        value={ledger}
        onChange={setLedger}
      />
      <ul className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-x-2.5 gap-y-3">
        {months.map((month) => (
          <li key={month} className="contents">
            <span className="text-sm text-muted-foreground">{monthName(month)}</span>
            <span
              className="h-3.5 min-w-px rounded bg-primary"
              style={{ width: `${(size(month) / longest) * 100}%` }}
            />
            <Num value={spent[ledger][month] ?? '0'} className="text-end" />
          </li>
        ))}
      </ul>
      {months.length === 0 && (
        <p className="py-3 text-center text-muted-foreground">{ar.months.empty}</p>
      )}
    </Fold>
  );
}
