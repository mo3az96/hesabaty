import { CloudUpload } from 'lucide-react';
import { Fragment, useState } from 'react';

import { Num } from '@/components/Num';
import { ar } from '@/i18n/ar';
import { dayName } from '@/lib/dates';
import { tell } from '@/lib/tell';
import type { Line, Person } from '@/lib/types';

import { EditLine } from './EditLine';

export const rowClass = 'flex w-full items-center justify-between gap-2.5 border-b px-0.5 py-2.5';

/** Lines under the days they belong to. Touching one opens it where it is. */
export function LineList({ lines, people }: { lines: Line[]; people: Person[] }) {
  const [editing, setEditing] = useState<string | null>(null);

  return lines.map((line, i) => (
    <Fragment key={line.uuid}>
      {line.date !== lines[i - 1]?.date && (
        <h2 className="mb-0.5 mt-3.5 text-sm font-semibold text-muted-foreground">
          {dayName(line.date)}
        </h2>
      )}
      {editing === line.uuid && !line.waiting ? (
        <EditLine line={line} people={people} onDone={() => setEditing(null)} />
      ) : (
        <button
          type="button"
          onClick={() => (line.waiting ? tell(ar.notebook.waitingHint) : setEditing(line.uuid))}
          className={`${rowClass} min-h-11 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {/* With a space, or the last letter takes the form it has before another. */}
            {line.description}{' '}
            {line.person_id && (
              <span className="ms-0.5 rounded-full bg-accent px-2.5 py-px text-[13px]">
                {people.find((person) => person.id === line.person_id)?.name}
              </span>
            )}
            {line.waiting && (
              <CloudUpload
                role="img"
                aria-label={ar.notebook.waiting}
                className="ms-0.5 inline size-4 text-muted-foreground"
              />
            )}
          </span>
          <Num value={line.amount} signed />
        </button>
      )}
    </Fragment>
  ));
}
