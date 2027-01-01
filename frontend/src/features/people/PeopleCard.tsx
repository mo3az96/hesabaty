import { Archive, ArchiveRestore, Check, Pencil } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import type { Person } from '@/lib/types';

const t = ar.people;

/** The names offered beside a line: add, rename, put away. */
export function PeopleCard({ people }: { people: Person[] }) {
  const { act, busy } = useAct();
  const [adding, setAdding] = useState('');
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const change = (id: number, changes: Partial<Person>) =>
    act(() => http.put(`/people/${id}`, changes));
  const archived = people.filter((person) => person.archived);

  const row = (person: Person) => (
    <li key={person.id} className="flex min-h-12 items-center gap-1">
      {editing?.id === person.id ? (
        <form
          className="flex flex-1 gap-2 py-1"
          onSubmit={(event) => {
            event.preventDefault();
            void change(person.id, { name: editing.name.trim() }).then(
              (saved) => saved && setEditing(null),
            );
          }}
        >
          <Input
            autoFocus
            aria-label={t.rename}
            maxLength={60}
            className="h-11"
            value={editing.name}
            onChange={(event) => setEditing({ id: person.id, name: event.target.value })}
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
          <span className="min-w-0 flex-1 truncate font-semibold">{person.name}</span>
          {!person.archived && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${ar.common.edit} ${person.name}`}
              onClick={() => setEditing({ id: person.id, name: person.name })}
            >
              <Pencil />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            disabled={busy}
            aria-label={`${person.archived ? t.unarchive : t.archive} ${person.name}`}
            onClick={() => void change(person.id, { archived: !person.archived })}
          >
            {person.archived ? <ArchiveRestore /> : <Archive />}
          </Button>
        </>
      )}
    </li>
  );

  return (
    <Card>
      <CardTitle>{t.title}</CardTitle>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void act(() => http.post('/people', { name: adding.trim() })).then(
            (saved) => saved && setAdding(''),
          );
        }}
      >
        <Input
          aria-label={t.add}
          placeholder={t.add}
          maxLength={60}
          value={adding}
          onChange={(event) => setAdding(event.target.value)}
        />
        <Button type="submit" className="h-12" disabled={busy || !adding.trim()}>
          {ar.common.add}
        </Button>
      </form>
      <ul className="mt-1 divide-y">{people.filter((person) => !person.archived).map(row)}</ul>
      {archived.length > 0 && (
        <details>
          <summary className="flex h-11 cursor-pointer items-center font-bold text-muted-foreground">
            {t.archived} ({archived.length})
          </summary>
          <ul className="divide-y">{archived.map(row)}</ul>
        </details>
      )}
    </Card>
  );
}
