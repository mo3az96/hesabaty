import { CalendarClock, ChevronLeft, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { ar } from '@/i18n/ar';
import { formatAmount } from '@/lib/money';
import type { Summary } from '@/lib/types';

const pages: Record<Summary['reminders'][number]['kind'], string> = {
  payday: '/payday',
  week: '/house?start=1',
  shortfall: '/house',
};

export function Reminders({ reminders }: { reminders: Summary['reminders'] }) {
  return reminders.map(({ kind, amount }) => {
    const Icon = kind === 'shortfall' ? TriangleAlert : CalendarClock;
    return (
      <Link
        key={kind}
        to={pages[kind]}
        className="flex min-h-14 items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-5 shrink-0 text-warning" />
        <span className="flex-1">
          {ar.reminders[kind]} {amount && formatAmount(amount)}
        </span>
        <ChevronLeft className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    );
  });
}
