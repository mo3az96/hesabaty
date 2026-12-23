import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    // Kept for a week, so that a page opens with its last numbers and then refreshes.
    queries: { retry: false, networkMode: 'always', gcTime: 7 * 24 * 3600_000 },
  },
});
