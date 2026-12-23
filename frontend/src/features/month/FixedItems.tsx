import { CalendarCheck } from 'lucide-react';
import { useState } from 'react';

import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { type ConfirmDraft, ConfirmSheet } from '@/features/operations/ConfirmSheet';
import { useTopUp } from '@/features/operations/topUp';
import { ar } from '@/i18n/ar';
import { useOutbox } from '@/lib/offline/outbox';
import type { Bootstrap, FixedItem } from '@/lib/types';

/** This month's fixed items that are still to be paid. */
export function UnpaidItems({ data, unpaid }: { data: Bootstrap; unpaid: number[] }) {
  const { draft, instead, forget } = useTopUp<ConfirmDraft & { item: number }>(data.accounts);
  const [paying, setPaying] = useState<FixedItem | null>(
    data.fixed_items.find((i) => i.id === draft?.item) ?? null,
  );
  // Paid on the phone already, even if the server does not know yet.
  const sending = useOutbox().map((o) => o.input.fixed_item_id);
  const items = data.fixed_items.filter((i) => unpaid.includes(i.id) && !sending.includes(i.id));
  const pocket = data.accounts.find((a) => a.key === 'pocket');
  if (items.length === 0) return null;

  return (
    <Card>
      <CardTitle className="mb-1 flex items-center gap-2">
        <CalendarCheck className="size-4" />
        {ar.fixed.unpaid}
      </CardTitle>
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id} className="flex min-h-14 items-center gap-3">
            <span className="min-w-0 flex-1 truncate font-semibold">{item.name}</span>
            <Money value={item.amount} />
            <Button variant="soft" onClick={() => setPaying(item)}>
              {ar.fixed.pay}
            </Button>
          </li>
        ))}
      </ul>
      {paying && pocket && (
        <ConfirmSheet
          title={paying.name}
          amount={paying.amount}
          paidFrom={pocket}
          draft={draft?.item === paying.id ? draft : undefined}
          instead={(typed) => instead({ ...typed, item: paying.id })}
          build={() => ({
            type: 'expense',
            account_id: pocket.id,
            fixed_item_id: paying.id,
            description: paying.name,
            category_id: paying.category_id,
            person_id: paying.person_id,
          })}
          onClose={() => {
            setPaying(null);
            forget();
          }}
        />
      )}
    </Card>
  );
}
