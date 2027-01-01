import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

/** Renders with what every screen has around it. `data` is what the server is taken to have answered, by the two parts of the query key. */
export function show(children: ReactNode, data: Record<string, Record<string, unknown>> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  Object.entries(data).forEach(([key, answers]) =>
    Object.entries(answers).forEach(([rest, value]) => client.setQueryData([key, rest], value)),
  );
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>,
  );
}
