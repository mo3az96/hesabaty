import { useQuery, useQueryClient } from '@tanstack/react-query';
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

const at = (moment: string) => `${dayName(moment.slice(0, 10))} ${moment.slice(11, 16)}`;
const when = (backup: Backup) => at(backup.at);

export function BackupCard() {
  const client = useQueryClient();
  const backups = useQuery({
    queryKey: ['backups'],
    queryFn: async () =>
      (await http.get<{ data: Backup[]; downloaded_at: string | null }>('/backups')).data,
  });
  const [busy, setBusy] = useState(false);
  const [last, ...older] = backups.data?.data ?? [];

  const get = async (path: string, name: string, then?: () => Promise<void>) => {
    setBusy(true);
    try {
      await download(path, name);
      await then?.();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const getBackup = ({ name }: Backup) =>
    get(`/backups/${name}`, `hesabaty-${name}`, async () => {
      await http.post('/backups/downloaded');
      await Promise.all(
        ['backups', 'summary'].map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
    });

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
      {backups.data && (
        <p>
          {backups.data.downloaded_at
            ? `${ar.backup.downloaded}: ${at(backups.data.downloaded_at)}`
            : ar.backup.neverDownloaded}
        </p>
      )}
      {last && (
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() => void getBackup(last)}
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
                  onClick={() => void getBackup(backup)}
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
