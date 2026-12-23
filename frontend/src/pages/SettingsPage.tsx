import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';

import { Segmented } from '@/components/Choice';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm';
import { BudgetCard } from '@/features/house/BudgetCard';
import { BackupCard } from '@/features/manage/BackupCard';
import { DollarCard } from '@/features/manage/DollarCard';
import { ar } from '@/i18n/ar';
import { errorMessage, http } from '@/lib/api';
import { sessionKey } from '@/lib/session';
import { setTheme, type Theme, useTheme } from '@/lib/theme';

export function SettingsPage() {
  const client = useQueryClient();
  const theme = useTheme();
  const [changing, setChanging] = useState(false);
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

  return (
    <div className="space-y-3">
      <nav aria-label={ar.manage.lists} className="divide-y rounded-xl border bg-card">
        {(
          [
            ['/setup', ar.setup.title],
            ['/settings/wallets', ar.manage.wallets],
            ['/settings/categories', ar.manage.categories],
            ['/uncategorised', ar.manage.uncategorised],
            ['/settings/people', ar.manage.people],
            ['/settings/fixed', ar.fixed.title],
            ['/settings/contributors', ar.contributors.title],
            ['/settings/months', ar.months.title],
          ] as const
        ).map(([path, label]) => (
          <Link
            key={path}
            to={path}
            className="flex min-h-14 items-center justify-between px-4 font-bold first:rounded-t-xl last:rounded-b-xl hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            {label}
            <ChevronLeft className="size-5 text-muted-foreground" />
          </Link>
        ))}
      </nav>

      <BudgetCard />
      <DollarCard />

      <BackupCard />

      <Card>
        <CardTitle>{ar.settings.theme}</CardTitle>
        <Segmented
          label={ar.settings.theme}
          options={Object.entries(ar.settings.themes) as [Theme, string][]}
          value={theme}
          onChange={setTheme}
        />
      </Card>

      <Card className="space-y-3">
        <CardTitle>{ar.settings.account}</CardTitle>
        {changing ? (
          <ChangePasswordForm onDone={() => setChanging(false)} />
        ) : (
          <Button variant="outline" className="w-full" onClick={() => setChanging(true)}>
            {ar.auth.changePassword}
          </Button>
        )}
        <Button
          variant="outline"
          className="w-full"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await http.post('/auth/logout-others');
              toast.success(ar.auth.loggedOutOthers);
            })
          }
        >
          {ar.auth.logoutOthers}
        </Button>
        <Button
          variant="destructive"
          className="w-full"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await http.post('/auth/logout');
              client.clear();
              client.setQueryData(sessionKey, null);
            })
          }
        >
          {ar.auth.logout}
        </Button>
      </Card>
    </div>
  );
}
