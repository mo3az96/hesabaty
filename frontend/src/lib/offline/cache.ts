import { dehydrate, type DehydratedState, hydrate, type QueryClient } from '@tanstack/react-query';

import { change, read } from './db';

/** Answers that are only good for the moment. */
const NOT_KEPT = ['preview', 'operation', 'backups'];
const OLDEST = 7 * 24 * 3600_000;

interface Kept {
  build: string;
  state: DehydratedState;
}

/** The last answers of the server, so that the app opens at once. Another build may expect other fields. */
export async function restore(client: QueryClient): Promise<void> {
  const kept = await read<Kept | undefined>('cache', (store) => store.get('queries'));
  if (kept?.build === __BUILD__) hydrate(client, kept.state);
}

export function keep(client: QueryClient): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    timer = undefined;
    const state = dehydrate(client, {
      shouldDehydrateMutation: () => false,
      shouldDehydrateQuery: ({ queryKey, state: { status, data, dataUpdatedAt } }) =>
        status !== 'pending' &&
        data != null &&
        dataUpdatedAt > Date.now() - OLDEST &&
        !NOT_KEPT.includes(String(queryKey[0])),
    });
    void change('cache', (store) => store.put({ build: __BUILD__, state }, 'queries')).catch(
      () => undefined,
    );
  };
  client.getQueryCache().subscribe(() => {
    timer ??= setTimeout(write, 1000);
  });
}

export function clearCache(): Promise<void> {
  return change('cache', (store) => store.clear());
}
