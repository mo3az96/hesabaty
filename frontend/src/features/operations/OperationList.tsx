import { House } from 'lucide-react';
import { useState } from 'react';

import { Money } from '@/components/Money';
import { ar } from '@/i18n/ar';
import type { Bootstrap, Operation } from '@/lib/types';
import { cn } from '@/lib/utils';

import { describe } from './describe';
import { OperationSheet } from './OperationSheet';

function Row({
  operation,
  data,
  onOpen,
}: {
  operation: Operation;
  data: Bootstrap;
  onOpen: () => void;
}) {
  const view = describe(operation, data);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-bold">
          {view.household && (
            <House
              aria-label={ar.entry.household}
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
          <span className="truncate">{view.title}</span>
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {view.details.join('، ')}
        </span>
      </span>
      <Money
        value={view.direction === 'expense' ? `-${view.amount}` : view.amount}
        currency={view.currency}
        className={cn(
          view.direction === 'expense' && 'text-expense',
          view.direction === 'income' && 'text-income',
          !view.direction && 'text-muted-foreground',
        )}
      />
    </button>
  );
}

/** Operations in one card. A tap opens the details, with edit and delete. */
export function OperationList({ operations, data }: { operations: Operation[]; data: Bootstrap }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const open = operations.find((o) => o.id === openId);

  return (
    <>
      <div className="divide-y overflow-hidden rounded-xl border bg-card">
        {operations.map((o) => (
          <Row key={o.id} operation={o} data={data} onOpen={() => setOpenId(o.id)} />
        ))}
      </div>
      {open && <OperationSheet operation={open} data={data} onClose={() => setOpenId(null)} />}
    </>
  );
}
