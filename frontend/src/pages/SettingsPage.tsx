import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { Segmented } from '@/components/Choice';
import { BackTo } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm';
import { PeopleCard } from '@/features/people/PeopleCard';
import { BackupCard } from '@/features/settings/BackupCard';
import { ar } from '@/i18n/ar';
import { errorMessage, http } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { monthOf, today } from '@/lib/dates';
import { useNotebook } from '@/lib/notebook';
import { clearCache } from '@/lib/offline/cache';
import { clearOutbox, useOutbox } from '@/lib/offline/outbox';
import { sessionKey } from '@/lib/session';
import { setTheme, type Theme, useTheme } from '@/lib/theme';

export function SettingsPage() {
  const client = useQueryClient();
  const theme = useTheme();
  const unsent = useOutbox();
  const { around } = useNotebook(monthOf(today()));
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    if (unsent.length > 0) {
      const yes = await confirm({
        title: `${ar.outbox.logoutTitle}: ${unsent.length}`,
        lines: [ar.outbox.logoutBody],
        action: ar.outbox.logoutAction,
      });
      if (!yes) return;
    }
    setBusy(true);
    try {
      await http.post('/auth/logout');
      client.clear();
      client.setQueryData(sessionKey, null);
      await Promise.all([clearOutbox(), clearCache()]);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <BackTo title={ar.nav.settings} />
      <div className="space-y-3">
        {around && <PeopleCard people={around.people} />}
        <Card>
          <CardTitle>{ar.settings.theme}</CardTitle>
          <Segmented
            label={ar.settings.theme}
            options={Object.entries(ar.settings.themes) as [Theme, string][]}
            value={theme}
            onChange={setTheme}
          />
        </Card>
        <BackupCard />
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
            variant="destructive"
            className="w-full"
            disabled={busy}
            onClick={() => void signOut()}
          >
            {ar.auth.logout}
          </Button>
        </Card>
      </div>
    </>
  );
}
