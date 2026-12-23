import { useState } from 'react';

import { DateInput } from '@/components/DateInput';
import { Field } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';

/** Starts a month, or moves the start of an existing one. */
export function MonthForm({
  id,
  date: initial,
  action,
  onSaved,
}: {
  id?: number;
  date: string;
  action: string;
  onSaved?: () => void;
}) {
  const { act, busy, errors } = useAct();
  const [date, setDate] = useState(initial);

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void act(() =>
          id
            ? http.put(`/months/${id}`, { start_date: date })
            : http.post('/months', { start_date: date }),
        ).then((saved) => saved && onSaved?.());
      }}
    >
      <div className="min-w-0 flex-1">
        <Field id={`month-${id ?? 'new'}`} label={ar.months.start} error={errors.start_date?.[0]}>
          <DateInput id={`month-${id ?? 'new'}`} value={date} onChange={setDate} />
        </Field>
      </div>
      <Button type="submit" className="h-12" disabled={busy}>
        {action}
      </Button>
    </form>
  );
}
