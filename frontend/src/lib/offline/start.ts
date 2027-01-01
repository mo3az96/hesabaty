import type { QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { ar } from '@/i18n/ar';
import { http } from '@/lib/api';
import { arrived } from '@/lib/notebook';
import { refresh } from '@/lib/refresh';
import { sessionKey } from '@/lib/session';

import { keep, restore } from './cache';
import { isOnline, onConnection, setOnline } from './connection';
import { forgetOldApp } from './db';
import { loadOutbox } from './outbox';
import { setReporter, sync } from './sync';

const PROBE = 20_000;

/** Storage that is slow or blocked must not stop the app from opening. */
const atMost = (ms: number, work: Promise<unknown>) =>
  Promise.race([work.catch(() => undefined), new Promise((resolve) => setTimeout(resolve, ms))]);

/** Runs before the first page is drawn. */
export async function startOffline(client: QueryClient) {
  forgetOldApp();
  await atMost(1500, Promise.all([restore(client), loadOutbox()]));
  // Shown from memory, but always asked again.
  void client.invalidateQueries({ queryKey: sessionKey });
  keep(client);

  setReporter(
    (line) => arrived(client, line),
    ({ refused }) => {
      void refresh(client);
      if (refused) toast.error(ar.outbox.refused);
    },
  );
  onConnection((online) => {
    if (!online) return;
    void client.invalidateQueries();
    void sync();
  });

  const probe = () => {
    if (!isOnline()) void http.get('/health', { timeout: 8000 }).catch(() => undefined);
  };
  window.addEventListener('offline', () => setOnline(false));
  window.addEventListener('online', probe);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    probe();
    void sync();
  });
  setInterval(() => !document.hidden && probe(), PROBE);
  probe();
  void sync();
}
