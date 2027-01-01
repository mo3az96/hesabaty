import { X } from 'lucide-react';
import { useState } from 'react';

import { Chip } from '@/components/Choice';
import { Num } from '@/components/Num';
import { ar } from '@/i18n/ar';
import { monthOf, today } from '@/lib/dates';
import { isPositive } from '@/lib/money';
import { totals } from '@/lib/notebook';
import type { Ledger, Notebook } from '@/lib/types';

import { LineList, rowClass } from './LineList';

const t = ar.notebook;
const isZero = (amount: string) => !/[1-9]/.test(amount);

/** One month of one ledger: what it comes to, what it began with, and its lines. A person's total shows only their lines. */
export function MonthPage({ book, ledger }: { book: Notebook; ledger: Ledger }) {
  const lines = book.lines.filter((line) => line.ledger === ledger);
  const { income, spent, drawer, people } = totals(lines);
  const carried = book.carried[ledger];
  const [person, setPerson] = useState<number | null>(null);
  // Their last line of the month may be edited or deleted while it is chosen.
  const only = person !== null && people.has(person) ? person : null;
  const shown = only === null ? lines : lines.filter((line) => line.person_id === only);
  const perPerson = book.people.filter(({ id }) => id === only || !isZero(people.get(id) ?? '0'));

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
      {perPerson.length > 0 && (
        <div role="group" aria-label={t.perPerson} className="flex flex-wrap gap-2 pt-2.5">
          {perPerson.map(({ id, name }) => (
            <Chip
              key={id}
              selected={only === id}
              onClick={() => setPerson(only === id ? null : id)}
            >
              {name}: <Num value={people.get(id)!} />
              {only === id && <X aria-hidden className="ms-1.5 inline size-4" />}
            </Chip>
          ))}
        </div>
      )}
      {only === null && !isZero(carried) && (
        <p className={`${rowClass} mt-1 text-muted-foreground`}>
          {t.carried}
          <Num value={carried} />
        </p>
      )}
      {shown.length > 0 ? (
        <LineList lines={shown} people={book.people} />
      ) : (
        <p className="py-5 text-center text-muted-foreground">
          {book.month === monthOf(today()) ? t.empty : t.emptyMonth}
        </p>
      )}
    </>
  );
}
