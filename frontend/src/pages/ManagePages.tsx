import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleCheckBig } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Segmented } from '@/components/Choice';
import { Money } from '@/components/Money';
import { Empty, Failed, Loading } from '@/components/States';
import { Card, CardTitle } from '@/components/ui/card';
import { WithData } from '@/components/WithData';
import { NameList } from '@/features/manage/NameList';
import { selectClass } from '@/components/ui/select';
import { ar } from '@/i18n/ar';
import { errorMessage, http } from '@/lib/api';
import { refresh } from '@/lib/data';
import type { Currency } from '@/lib/types';

/** Add, rename and archive through one endpoint, then reload the lists. */
function useCrud(path: string) {
  const client = useQueryClient();
  const after = async (work: Promise<unknown>) => {
    await work;
    await refresh(client);
  };

  return {
    add: (body: object) => after(http.post(path, body)),
    rename: (id: number, name: string) => after(http.put(`${path}/${id}`, { name })),
    archive: (id: number, archived: boolean) => after(http.put(`${path}/${id}`, { archived })),
  };
}

export function WalletsPage() {
  const crud = useCrud('/accounts');
  const [currency, setCurrency] = useState<Currency>('EGP');

  return (
    <WithData>
      {({ accounts }) => (
        <div className="space-y-4">
          <Segmented
            label={ar.manage.currency}
            options={[
              ['EGP', ar.manage.pounds],
              ['USD', ar.manage.dollars],
            ]}
            value={currency}
            onChange={setCurrency}
          />
          <NameList
            addLabel={ar.manage.newName}
            items={accounts
              .filter((a) => ['wallet', 'savings', 'house'].includes(a.kind))
              .map((a) => ({
                ...a,
                fixed: a.kind === 'house',
                hint: a.currency === 'USD' ? ar.manage.dollars : undefined,
              }))}
            onAdd={(name) => crud.add({ kind: 'wallet', name, currency })}
            onRename={crud.rename}
            onArchive={crud.archive}
          />
        </div>
      )}
    </WithData>
  );
}

export function CategoriesPage() {
  const crud = useCrud('/categories');
  const [direction, setDirection] = useState<'expense' | 'income'>('expense');

  return (
    <WithData>
      {({ categories }) => (
        <div className="space-y-4">
          <Segmented
            label={ar.manage.categories}
            options={[
              ['expense', ar.entry.expense],
              ['income', ar.entry.income],
            ]}
            value={direction}
            onChange={setDirection}
          />
          <NameList
            key={direction}
            addLabel={ar.manage.newName}
            items={categories.filter((c) => c.direction === direction)}
            onAdd={(name) => crud.add({ name, direction })}
            onRename={crud.rename}
            onArchive={crud.archive}
          />
        </div>
      )}
    </WithData>
  );
}

export function PeoplePage() {
  const people = useCrud('/people');
  const accounts = useCrud('/accounts');

  return (
    <WithData>
      {(data) => (
        <div className="space-y-4">
          <NameList
            addLabel={ar.manage.newName}
            items={data.people}
            onAdd={(name) => people.add({ name })}
            onRename={people.rename}
            onArchive={people.archive}
          />
          <Card>
            <CardTitle className="mb-1">{ar.manage.personAccount}</CardTitle>
            <p className="mb-3 text-sm text-muted-foreground">{ar.manage.personAccountHint}</p>
            <NameList
              addLabel={ar.manage.newName}
              items={data.accounts.filter((a) => a.kind === 'person')}
              onAdd={(name) => accounts.add({ kind: 'person', name, currency: 'EGP' })}
              onRename={accounts.rename}
              onArchive={accounts.archive}
            />
          </Card>
        </div>
      )}
    </WithData>
  );
}

interface Uncategorised {
  key: string;
  description: string;
  times: number;
  total: string;
}

export function UncategorisedPage() {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ['uncategorised'],
    queryFn: async () =>
      (await http.get<{ data: Uncategorised[] }>('/categories/uncategorised')).data.data,
  });
  const [busy, setBusy] = useState<string | null>(null);

  if (list.isPending) return <Loading />;
  if (list.isLoadingError) return <Failed error={list.error} onRetry={() => void list.refetch()} />;
  if (list.data.length === 0)
    return <Empty icon={CircleCheckBig} text={ar.manage.allCategorised} />;

  const choose = async (key: string, category_id: number) => {
    setBusy(key);
    try {
      await http.post('/categories/categorise', { key, category_id });
      await refresh(client);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <WithData>
      {({ categories }) => (
        <ul className="divide-y rounded-xl border bg-card">
          {list.data.map((row) => (
            <li key={row.key} className="space-y-2 p-4">
              <p className="flex justify-between gap-3">
                <span className="min-w-0 break-words font-bold">{row.description}</span>
                <span className="whitespace-nowrap text-sm text-muted-foreground">
                  {row.times} {ar.manage.times} · <Money value={row.total} />
                </span>
              </p>
              <select
                aria-label={`${ar.manage.choose}: ${row.description}`}
                className={selectClass}
                value=""
                disabled={busy === row.key}
                onChange={(event) => void choose(row.key, Number(event.target.value))}
              >
                <option value="" disabled>
                  {ar.manage.choose}
                </option>
                {categories
                  .filter((c) => c.direction === 'expense' && !c.archived && !c.automatic)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </WithData>
  );
}
