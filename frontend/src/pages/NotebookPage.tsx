import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search as SearchIcon, X } from 'lucide-react';
import { useState } from 'react';

import { Headline } from '@/components/Headline';
import { iconButton, TopIcons } from '@/components/layout/AppLayout';
import { Num } from '@/components/Num';
import { Failed, Loading } from '@/components/States';
import { EntryForm } from '@/features/notebook/EntryForm';
import { MonthPage } from '@/features/notebook/MonthPage';
import { Search } from '@/features/notebook/Search';
import { ar } from '@/i18n/ar';
import { addMonths, monthName, monthOf, today } from '@/lib/dates';
import { add, isNegative } from '@/lib/money';
import { ledgers, useNotebook } from '@/lib/notebook';
import { refresh } from '@/lib/refresh';
import type { Ledger } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Stays chosen while I look at the other tab. */
let lastLedger: Ledger = 'me';

export function NotebookPage() {
  const client = useQueryClient();
  const [ledger, setLedger] = useState(lastLedger);
  /** Null is this month, also after it ends. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const now = monthOf(today());
  const month = chosen ?? now;
  const { book, around, error, retry } = useNotebook(month);
  const go = (to: string) => setChosen(to === now ? null : to);

  return (
    <>
      <TopIcons>
        <button
          type="button"
          aria-label={searching ? ar.notebook.closeSearch : ar.notebook.search}
          onClick={() => setSearching(!searching)}
          className={iconButton}
        >
          {searching ? <X /> : <SearchIcon />}
        </button>
      </TopIcons>
      <Headline
        title={ar.notebook.have}
        value={around && add(around.balances.me, around.balances.house)}
        size={56}
      />

      <div className="grid grid-cols-2 gap-2.5">
        {ledgers.map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={ledger === one}
            onClick={() => setLedger((lastLedger = one))}
            className={cn(
              'min-w-0 rounded-lg border-2 p-2.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              ledger === one ? 'border-primary bg-accent' : 'bg-card',
            )}
          >
            <span className="block text-[15px] text-muted-foreground">
              {ar.notebook.ledgers[one]}
            </span>
            {around ? (
              <Num
                value={around.balances[one]}
                className={cn(
                  around.balances[one].length > 12 ? 'text-base' : 'text-[22px]',
                  isNegative(around.balances[one]) && 'text-expense',
                )}
              />
            ) : (
              '…'
            )}
          </button>
        ))}
      </div>

      <EntryForm
        ledger={ledger}
        people={around?.people ?? []}
        descriptions={around?.descriptions[ledger] ?? []}
        onChanged={() => void refresh(client)}
      />

      {searching ? (
        <Search ledger={ledger} people={around?.people ?? []} />
      ) : (
        <section className="mt-3">
          <div className="-mx-2 flex items-center justify-between">
            <button
              type="button"
              aria-label={ar.notebook.previousMonth}
              disabled={!around?.first_month || month <= around.first_month}
              onClick={() => go(addMonths(month, -1))}
              className={iconButton}
            >
              <ChevronRight />
            </button>
            <h2 className="font-bold">{monthName(month)}</h2>
            <button
              type="button"
              aria-label={ar.notebook.nextMonth}
              disabled={month >= now}
              onClick={() => go(addMonths(month, 1))}
              className={iconButton}
            >
              <ChevronLeft />
            </button>
          </div>
          {book ? (
            <MonthPage key={`${month} ${ledger}`} book={book} ledger={ledger} />
          ) : error ? (
            <Failed error={error} onRetry={retry} />
          ) : (
            <Loading />
          )}
        </section>
      )}
    </>
  );
}
