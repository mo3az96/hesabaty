import { Archive, ArchiveRestore, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { AmountInput } from '@/components/AmountInput';
import { Field } from '@/components/Field';
import { Money } from '@/components/Money';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { finished, formatPlain, isPositive } from '@/lib/money';

interface Item {
  id: number;
  name: string;
  amount: string;
  archived: boolean;
}

/** Names with a monthly amount, each opening in a sheet. `extra` adds the fields a list has beyond those two. */
export function AmountList<T extends Item>({
  path,
  items,
  empty,
  amountLabel,
  blank,
  hint,
  extra,
}: {
  path: string;
  items: T[];
  empty: string;
  amountLabel: string;
  blank: Omit<T, keyof Item>;
  hint?: (item: T) => string | undefined;
  extra: (item: Omit<T, 'id'>, set: (changes: Partial<T>) => void) => ReactNode;
}) {
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const shown = items.filter((i) => !i.archived);
  const archived = items.filter((i) => i.archived);
  const row = (item: T) => (
    <li key={item.id}>
      <button
        type="button"
        onClick={() => setEditing(item)}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-start hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{item.name}</span>
          {hint?.(item) && <span className="text-sm text-muted-foreground">{hint(item)}</span>}
        </span>
        <Money value={item.amount} />
      </button>
    </li>
  );

  return (
    <div className="space-y-3">
      {shown.length > 0 ? (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">{shown.map(row)}</ul>
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          {empty}
        </p>
      )}
      <Button variant="soft" className="w-full" onClick={() => setEditing('new')}>
        <Plus />
        {ar.common.add}
      </Button>
      {archived.length > 0 && (
        <details>
          <summary className="flex h-11 cursor-pointer items-center font-bold text-muted-foreground">
            {ar.manage.archived} ({archived.length})
          </summary>
          <ul className="divide-y overflow-hidden rounded-xl border bg-card">
            {archived.map(row)}
          </ul>
        </details>
      )}
      {editing && (
        <ItemSheet
          path={path}
          item={
            editing === 'new'
              ? ({ ...blank, name: '', amount: '', archived: false } as unknown as Omit<T, 'id'>)
              : editing
          }
          id={editing === 'new' ? undefined : editing.id}
          amountLabel={amountLabel}
          extra={extra}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function ItemSheet<T extends Item>({
  path,
  id,
  item,
  amountLabel,
  extra,
  onClose,
}: {
  path: string;
  id?: number;
  item: Omit<T, 'id'>;
  amountLabel: string;
  extra: (item: Omit<T, 'id'>, set: (changes: Partial<T>) => void) => ReactNode;
  onClose: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [draft, setDraft] = useState({ ...item, amount: formatPlain(item.amount) });
  const set = (changes: Partial<T>) => setDraft({ ...draft, ...changes });
  const ready = draft.name.trim() !== '' && isPositive(draft.amount);

  const send = async (body: object) => {
    if (await act(() => (id ? http.put(`${path}/${id}`, body) : http.post(path, body)))) onClose();
  };

  return (
    <Sheet title={item.name || ar.common.add} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !busy)
            void send({ ...draft, name: draft.name.trim(), amount: finished(draft.amount) });
        }}
      >
        <Field id="item-name" label={ar.manage.name} error={errors.name?.[0]}>
          <Input
            id="item-name"
            maxLength={60}
            value={draft.name}
            onChange={(event) => set({ name: event.target.value } as Partial<T>)}
          />
        </Field>
        <Field id="item-amount" label={amountLabel} error={errors.amount?.[0]}>
          <AmountInput
            id="item-amount"
            value={draft.amount}
            onChange={(amount) => set({ amount } as Partial<T>)}
          />
        </Field>
        {extra(draft, set)}
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={!ready || busy}>
            {ar.common.save}
          </Button>
          {id && (
            <Button
              variant="outline"
              className="flex-1"
              disabled={busy}
              onClick={() => void send({ archived: !item.archived })}
            >
              {item.archived ? <ArchiveRestore /> : <Archive />}
              {item.archived ? ar.manage.unarchive : ar.manage.archive}
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
