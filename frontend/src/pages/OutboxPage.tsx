import { CloudCheck } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import { Money } from '@/components/Money';
import { Empty } from '@/components/States';
import { Button } from '@/components/ui/button';
import { WithData } from '@/components/WithData';
import { asOperation } from '@/features/outbox/asOperation';
import { describe } from '@/features/operations/describe';
import { EntryForm } from '@/features/operations/EntryForm';
import { TransferForm } from '@/features/operations/TransferForm';
import { ar } from '@/i18n/ar';
import { confirm } from '@/lib/confirm';
import { dayName } from '@/lib/dates';
import { type Outgoing, useOutbox } from '@/lib/offline/outbox';
import { correct, discard } from '@/lib/offline/sync';
import type { Bootstrap } from '@/lib/types';

function Item({ item, data }: { item: Outgoing; data: Bootstrap }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const view = describe(asOperation(item), data);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
    } catch {
      toast.error(ar.errors.generic);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    const yes = await confirm({
      title: ar.outbox.discardTitle,
      lines: [ar.outbox.discardBody],
      action: ar.common.delete,
    });
    if (yes && !(await discard(item.uuid))) toast.info(ar.outbox.sentGone);
  };

  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{view.title}</span>
          <span className="text-sm text-muted-foreground">
            {[dayName(String(item.input.date)), ...view.details].join('، ')}
          </span>
        </span>
        <Money value={view.amount} currency={view.currency} />
      </div>
      {item.problem && <p className="font-semibold text-warning">{item.problem}</p>}
      <div className="flex flex-wrap gap-2">
        {item.state === 'review' && (
          <Button
            className="w-full"
            disabled={busy}
            onClick={() =>
              void run(() =>
                correct(item, { accept_negative: item.accept_negative || !!item.negative }),
              )
            }
          >
            {item.negative ? ar.outbox.anyway : ar.outbox.again}
          </Button>
        )}
        <Button
          variant="outline"
          className="flex-1"
          disabled={busy}
          onClick={() => navigate(`/outbox/${item.uuid}`)}
        >
          {ar.common.edit}
        </Button>
        <Button
          variant="destructive"
          className="flex-1"
          disabled={busy}
          onClick={() => void run(remove)}
        >
          {ar.common.delete}
        </Button>
      </div>
    </li>
  );
}

/** What is still on the phone only. */
export function OutboxPage() {
  const items = useOutbox();
  if (items.length === 0) return <Empty icon={CloudCheck} text={ar.outbox.empty} />;

  return (
    <WithData>
      {(data) => (
        <div className="space-y-5">
          {(['review', 'waiting'] as const).map((state) => {
            const list = items.filter((i) => i.state === state);
            return (
              list.length > 0 && (
                <section key={state}>
                  <h2 className="mb-2 text-sm font-bold text-muted-foreground">
                    {ar.outbox[state]}
                  </h2>
                  <ul className="divide-y rounded-xl border bg-card">
                    {list.map((item) => (
                      <Item key={item.uuid} item={item} data={data} />
                    ))}
                  </ul>
                  {state === 'waiting' && (
                    <p className="mt-2 text-sm text-muted-foreground">{ar.outbox.hint}</p>
                  )}
                </section>
              )
            );
          })}
        </div>
      )}
    </WithData>
  );
}

/** The usual form, filled with what was recorded. */
export function OutboxEditPage() {
  const { uuid } = useParams();
  const navigate = useNavigate();
  const items = useOutbox();
  // Kept from when the page opened: it may be sent while I am typing.
  const [item] = useState(() => items.find((i) => i.uuid === uuid));
  if (!item) return <Navigate to="/outbox" replace />;

  const send = async (input: Outgoing['input']) => {
    await correct(item, { input, changed: true });
    navigate('/outbox', { replace: true });
  };
  const operation = asOperation(item);

  return (
    <WithData>
      {(data) =>
        operation.is_transfer ? (
          <TransferForm data={data} editing={operation} onSend={send} onSaved={() => {}} />
        ) : (
          <EntryForm
            data={data}
            kind={operation.type === 'income' ? 'income' : 'expense'}
            editing={operation}
            onSend={send}
          />
        )
      }
    </WithData>
  );
}
