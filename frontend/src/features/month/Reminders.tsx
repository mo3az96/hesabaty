import { CalendarClock, ChevronLeft, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { ar } from '@/i18n/ar';
import { formatAmount } from '@/lib/money';
import type { Summary } from '@/lib/types';

type Reminder = Summary['reminders'][number];

const pages: Record<Reminder['kind'], (reminder: Reminder) => string> = {
  setup: () => '/setup',
  payday: () => '/payday',
  week: () => '/house?start=1',
  shortfall: () => '/house',
  jamiya: (r) => `/transfer?to=${r.account_id}`,
  payout: (r) => `/transfer?from=${r.account_id}`,
  backup: () => '/settings',
};

export function Reminders({ reminders }: { reminders: Summary['reminders'] }) {
  return reminders.map((reminder) => {
    const { kind, amount, name, account_id } = reminder;
    const Icon = kind === 'shortfall' || kind === 'backup' ? TriangleAlert : CalendarClock;
    return (
      <Link
        key={kind + (account_id ?? '')}
        to={pages[kind](reminder)}
        className="flex min-h-14 items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-5 shrink-0 text-warning" />
        <span className="flex-1">
          {ar.reminders[kind]}
          {name && ` ${name}:`} {amount && formatAmount(amount)}
        </span>
        <ChevronLeft className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    );
  });
}
