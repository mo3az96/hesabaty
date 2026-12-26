import { CalendarClock, ChevronLeft, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

import { payInstalment } from '@/features/wealth/payInstalment';
import { ar } from '@/i18n/ar';
import { formatAmount } from '@/lib/money';
import type { Account, Summary } from '@/lib/types';

type Reminder = Summary['reminders'][number];

const pages: Record<Reminder['kind'], (reminder: Reminder, accounts: Account[]) => string> = {
  setup: () => '/setup',
  payday: () => '/payday',
  week: () => '/house?start=1',
  shortfall: () => '/house',
  jamiya: (r, accounts) => payInstalment(accounts, r.account_id!, r.amount!),
  payout: (r) => `/transfer?from=${r.account_id}`,
  backup: () => '/settings',
  backup_none: () => '/settings',
  backup_download: () => '/settings',
  loan: (r) => `/wealth/people/${r.account_id}`,
  price_jump: () => '/settings/prices',
  price_stale: () => '/settings/prices',
  gold_gap: () => '/settings/prices',
  zakat: () => '/wealth/zakat',
};

export function Reminders({
  reminders,
  accounts,
}: {
  reminders: Summary['reminders'];
  accounts: Account[];
}) {
  return reminders.map((reminder) => {
    const { kind, amount, name, account_id } = reminder;
    const Icon = ['shortfall', 'backup', 'backup_none', 'price_jump', 'price_stale'].includes(kind)
      ? TriangleAlert
      : CalendarClock;
    return (
      <Link
        key={kind + (account_id ?? name ?? '')}
        to={pages[kind](reminder, accounts)}
        className="flex min-h-14 items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-5 shrink-0 text-warning" />
        <span className="flex-1">
          {ar.reminders[kind]}
          {name && ` ${name}${amount ? ':' : ''}`} {amount && formatAmount(amount)}
        </span>
        <ChevronLeft className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    );
  });
}
