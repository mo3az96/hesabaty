import { Archive, ArchiveRestore, Check, Pencil } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { errorMessage } from '@/lib/api';

export interface Named {
  id: number;
  name: string;
  archived: boolean;
  /** Needed by the app itself: can be renamed, not put away. */
  fixed?: boolean;
  hint?: string;
}

/** A list of names to add to, rename and put away. */
export function NameList({
  items,
  onAdd,
  onRename,
  onArchive,
  addLabel,
}: {
  items: Named[];
  onAdd?: (name: string) => Promise<void>;
  onRename: (id: number, name: string) => Promise<void>;
  onArchive: (id: number, archived: boolean) => Promise<void>;
  addLabel: string;
}) {
  const [adding, setAdding] = useState('');
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const row = (item: Named) => (
    <li key={item.id} className="flex min-h-14 items-center gap-1 py-1.5 pe-2 ps-4">
      {editing?.id === item.id ? (
        <form
          className="flex flex-1 gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              if (editing.name.trim() !== item.name) await onRename(item.id, editing.name.trim());
              setEditing(null);
            });
          }}
        >
          <Input
            autoFocus
            aria-label={ar.manage.newName}
            maxLength={60}
            className="h-11"
            value={editing.name}
            onChange={(event) => setEditing({ id: item.id, name: event.target.value })}
          />
          <Button
            type="submit"
            size="icon"
            className="shrink-0"
            aria-label={ar.common.save}
            disabled={busy || !editing.name.trim()}
          >
            <Check />
          </Button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{item.name}</span>
            {item.hint && <span className="text-sm text-muted-foreground">{item.hint}</span>}
          </span>
          {!item.archived && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${ar.common.edit} ${item.name}`}
              onClick={() => setEditing({ id: item.id, name: item.name })}
            >
              <Pencil />
            </Button>
          )}
          {!item.fixed && (
            <Button
              variant="ghost"
              size="icon"
              disabled={busy}
              aria-label={`${item.archived ? ar.manage.unarchive : ar.manage.archive} ${item.name}`}
              onClick={() => void run(() => onArchive(item.id, !item.archived))}
            >
              {item.archived ? <ArchiveRestore /> : <Archive />}
            </Button>
          )}
        </>
      )}
    </li>
  );

  const archived = items.filter((i) => i.archived);

  return (
    <div className="space-y-3">
      {onAdd && (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              await onAdd(adding.trim());
              setAdding('');
            });
          }}
        >
          <Input
            aria-label={addLabel}
            placeholder={addLabel}
            maxLength={60}
            value={adding}
            onChange={(event) => setAdding(event.target.value)}
          />
          <Button type="submit" className="h-12" disabled={busy || !adding.trim()}>
            {ar.common.add}
          </Button>
        </form>
      )}
      <ul className="divide-y rounded-xl border bg-card empty:hidden">
        {items.filter((i) => !i.archived).map(row)}
      </ul>
      {archived.length > 0 && (
        <details>
          <summary className="flex h-11 cursor-pointer items-center font-bold text-muted-foreground">
            {ar.manage.archived} ({archived.length})
          </summary>
          <ul className="divide-y rounded-xl border bg-card">{archived.map(row)}</ul>
        </details>
      )}
    </div>
  );
}
