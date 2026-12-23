import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Failed, Loading } from '@/components/States';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Sheet } from '@/components/ui/sheet';
import { MonthForm } from '@/features/month/MonthForm';
import { ar } from '@/i18n/ar';
import { useAct } from '@/lib/act';
import { http } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { fullDate, today } from '@/lib/dates';
import type { Month } from '@/lib/types';

export function MonthsPage() {
  const { act, busy } = useAct();
  const months = useQuery({
    queryKey: ['months'],
    queryFn: async () => (await http.get<{ data: Month[] }>('/months')).data.data,
  });
  const [editing, setEditing] = useState<Month | null>(null);

  if (months.isPending) return <Loading />;
  if (months.isLoadingError)
    return <Failed error={months.error} onRetry={() => void months.refetch()} />;

  const remove = async (month: Month) => {
    const yes = await confirm({
      title: ar.months.deleteTitle,
      lines: [ar.months.deleteBody],
      action: ar.common.delete,
    });
    if (yes && (await act(() => http.delete(`/months/${month.id}`)))) setEditing(null);
  };

  return (
    <div className="space-y-4">
      <Card>
        <MonthForm date={today()} action={ar.house.startMonth} />
      </Card>
      {months.data.length === 0 ? (
        <p className="text-center text-muted-foreground">{ar.months.empty}</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {months.data.map((month) => (
            <li key={month.id}>
              <button
                type="button"
                onClick={() => setEditing(month)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-start hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="font-semibold">{month.label}</span>
                <span className="text-sm text-muted-foreground">
                  {ar.months.start} {fullDate(month.start_date)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">{ar.months.hint}</p>
      {editing && (
        <Sheet title={editing.label} onClose={() => setEditing(null)}>
          <MonthForm
            id={editing.id}
            date={editing.start_date}
            action={ar.common.save}
            onSaved={() => setEditing(null)}
          />
          <Button
            variant="destructive"
            className="mt-4 w-full"
            disabled={busy}
            onClick={() => void remove(editing)}
          >
            <Trash2 />
            {ar.common.delete}
          </Button>
        </Sheet>
      )}
    </div>
  );
}
