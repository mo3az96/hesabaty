import type { QueryClient } from '@tanstack/react-query';

/** Everything on screen that a change may have touched. */
export function refresh(client: QueryClient) {
  return Promise.all(
    ['notebook', 'found', 'owned'].map((key) => client.invalidateQueries({ queryKey: [key] })),
  );
}
