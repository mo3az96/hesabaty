import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { ar } from '@/i18n/ar';
import { errorMessage, http } from '@/lib/api';
import { dayName, today } from '@/lib/dates';
import { download } from '@/lib/download';

interface Backup {
  name: string;
  size: number;
  at: string;
}

const when = (backup: Backup) => `${dayName(backup.at.slice(0, 10))} ${backup.at.slice(11, 16)}`;

export function BackupCard() {
  const backups = useQuery({
    queryKey: ['backups'],
    queryFn: async () => (await http.get<{ data: Backup[] }>('/backups')).data.data,
  });
  const [busy, setBusy] = useState(false);
  const [last, ...older] = backups.data ?? [];

  const get = async (path: string, name: string) => {
    setBusy(true);
    try {
      await download(path, name);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-3">
      <CardTitle className="mb-0">{ar.backup.title}</CardTitle>
      <p>
        {backups.isLoadingError
          ? errorMessage(backups.error)
          : last
            ? `${ar.backup.last}: ${when(last)}`
            : backups.isPending
              ? ar.common.loading
              : ar.backup.none}
        <span className="block text-sm text-muted-foreground">{ar.backup.hint}</span>
      </p>
      {last && (
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => void get(`/backups/${last.name}`, `hesabaty-${last.name}`)}
        >
          <Download />
          {ar.backup.download}
        </Button>
      )}
      <Button
        variant="outline"
        className="w-full"
        disabled={busy}
        onClick={() => void get('/export/operations.csv', `hesabaty-${today()}.csv`)}
      >
        <Download />
        {ar.backup.csv}
      </Button>
      {older.length > 0 && (
        <details>
          <summary className="flex h-11 cursor-pointer items-center font-bold text-muted-foreground">
            {ar.backup.older} ({older.length})
          </summary>
          <ul className="divide-y">
            {older.map((backup) => (
              <li key={backup.name} className="flex min-h-11 items-center justify-between">
                {when(backup)}
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${ar.backup.download} ${when(backup)}`}
                  disabled={busy}
                  onClick={() => void get(`/backups/${backup.name}`, `hesabaty-${backup.name}`)}
                >
                  <Download />
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
