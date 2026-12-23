import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm';
import { ar } from '@/i18n/ar';
import { errorMessage, http } from '@/lib/api';
import { sessionKey } from '@/lib/session';
import { setTheme, type Theme, useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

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
      <Card>
        <CardTitle id="theme-label">{ar.settings.theme}</CardTitle>
        <div
          role="radiogroup"
          aria-labelledby="theme-label"
          className="flex gap-1 rounded-lg bg-muted p-1"
        >
          {(Object.keys(ar.settings.themes) as Theme[]).map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={theme === name}
              onClick={() => setTheme(name)}
              className={cn(
                'h-11 flex-1 rounded-md text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                theme === name ? 'bg-card text-foreground' : 'text-muted-foreground',
              )}
            >
              {ar.settings.themes[name]}
            </button>
          ))}
        </div>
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
