import { Num } from '@/components/Num';
import { ar } from '@/i18n/ar';
import { monthOf, today } from '@/lib/dates';
import { isPositive } from '@/lib/money';
import { totals } from '@/lib/notebook';
import type { Ledger, Notebook } from '@/lib/types';

import { LineList, rowClass } from './LineList';

const t = ar.notebook;
const isZero = (amount: string) => !/[1-9]/.test(amount);

/** One month of one ledger: what it comes to, what it began with, and its lines. */
export function MonthPage({ book, ledger }: { book: Notebook; ledger: Ledger }) {
  const lines = book.lines.filter((line) => line.ledger === ledger);
  const { income, spent, drawer, people } = totals(lines);
  const carried = book.carried[ledger];
  const perPerson = book.people.filter(({ id }) => !isZero(people.get(id) ?? '0'));

  return (
    <>
      <dl className="grid grid-cols-3 border-y py-3 text-center">
        {[
          [t.in, income, 'text-income'],
          [t.spent, spent, 'text-expense'],
          [isPositive(drawer) ? t.cameFromDrawer : t.wentToDrawer, drawer.replace('-', ''), ''],
        ].map(([label, value, colour]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd>
              <Num value={value!} className={`text-lg ${colour}`} />
            </dd>
          </div>
        ))}
      </dl>
      {ledger === 'me' && perPerson.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 pt-2.5 text-sm text-muted-foreground">
          {perPerson.map(({ id, name }) => (
            <span key={id}>
              {name}: <Num value={people.get(id)!} />
            </span>
          ))}
        </p>
      )}
      {!isZero(carried) && (
        <p className={`${rowClass} mt-1 text-muted-foreground`}>
          {t.carried}
          <Num value={carried} />
        </p>
      )}
      {lines.length > 0 ? (
        <LineList lines={lines} people={book.people} />
      ) : (
        <p className="py-5 text-center text-muted-foreground">
          {book.month === monthOf(today()) ? t.empty : t.emptyMonth}
        </p>
      )}
    </>
  );
}
