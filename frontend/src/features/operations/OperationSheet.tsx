import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useDelete } from '@/lib/data';
import { dayName } from '@/lib/dates';
import { formatAmount } from '@/lib/money';
import type { Bootstrap, Operation } from '@/lib/types';

import { describe, editable } from './describe';

export function OperationSheet({
  operation,
  data,
  onClose,
}: {
  operation: Operation;
  data: Bootstrap;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const remove = useDelete();
  const [busy, setBusy] = useState(false);
  const view = describe(operation, data);
  const rows = [
    [ar.log.group, ar.types[operation.type]],
    [ar.entry.date, dayName(operation.date)],
    [ar.entry.category, data.categories.find((c) => c.id === operation.category_id)?.name],
    [ar.entry.person, data.people.find((p) => p.id === operation.person_id)?.name],
    [ar.transfer.fee, operation.input.fee && formatAmount(operation.input.fee)],
    [ar.entry.rate, operation.input.rate && formatAmount(operation.input.rate.replace(/0+$/, ''))],
    [ar.entry.note, operation.note],
  ].filter(([, value]) => value);

  return (
    <Sheet title={view.title} onClose={onClose}>
      <Money value={view.amount} currency={view.currency} className="text-3xl" />
      <dl className="my-4 space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words font-semibold">{value}</dd>
          </div>
        ))}
        {operation.movements.map((m) => {
          const account = data.accounts.find((a) => a.id === m.account_id);
          return (
            account && (
              <div key={m.account_id} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{account.name}</dt>
                <dd>
                  <Money value={m.amount} currency={account.currency} />
                </dd>
              </div>
            )
          );
        })}
      </dl>
      <div className="flex gap-2">
        {editable(operation) && (
          <Button className="flex-1" onClick={() => navigate(`/edit/${operation.id}`)}>
            <Pencil />
            {ar.common.edit}
          </Button>
        )}
        <Button
          variant="destructive"
          className="flex-1"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void remove(operation).then((done) => (done ? onClose() : setBusy(false)));
          }}
        >
          <Trash2 />
          {ar.common.delete}
        </Button>
      </div>
    </Sheet>
  );
}
