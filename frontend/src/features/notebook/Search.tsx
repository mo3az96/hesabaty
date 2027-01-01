import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { Failed, Loading } from '@/components/States';
import { Input } from '@/components/ui/input';
import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { useDebounced } from '@/lib/debounce';
import type { Ledger, Line, Person } from '@/lib/types';

import { LineList } from './LineList';

/** In all months of the selected ledger. */
export function Search({ ledger, people }: { ledger: Ledger; people: Person[] }) {
  const [text, setText] = useState('');
  const words = useDebounced(text.trim(), 300);
  const found = useQuery({
    queryKey: ['found', ledger, words],
    queryFn: async () =>
      (await http.get<{ data: Line[] }>('/lines', { params: { ledger, q: words } })).data.data,
    enabled: words !== '',
  });

  return (
    <div className="mt-4">
      <Input
        autoFocus
        type="search"
        enterKeyHint="search"
        aria-label={ar.notebook.search}
        placeholder={`${ar.notebook.search}: ${ar.notebook.ledgers[ledger]}`}
        maxLength={120}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {words !== '' &&
        (found.data ? (
          found.data.length > 0 ? (
            <LineList lines={found.data} people={people} />
          ) : (
            <p className="py-5 text-center text-muted-foreground">{ar.notebook.nothingFound}</p>
          )
        ) : (
          <div className="mt-4">
            {found.error ? (
              <Failed error={found.error} onRetry={() => void found.refetch()} />
            ) : (
              <Loading />
            )}
          </div>
        ))}
    </div>
  );
}
