import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { toast } from 'sonner';

import { ar } from '@/i18n/ar';

import { errorBody, errorMessage, http } from './api';
import { confirm } from './confirm';
import type { Bootstrap, Operation, Prices, Setup, Statement, Wealth, Zakat } from './types';

export function useBootstrap() {
  return useQuery({
    queryKey: ['bootstrap'],
    queryFn: async () => (await http.get<{ data: Bootstrap }>('/bootstrap')).data.data,
    staleTime: 60_000,
  });
}

/** Everything on screen that a saved operation may have changed. */
export function refresh(client: QueryClient) {
  return Promise.all(
    [
      'bootstrap',
      'summary',
      'operations',
      'preview',
      'uncategorised',
      'household',
      'months',
      'payday',
      'setup',
      'wealth',
      'prices',
      'statement',
      'zakat',
      'reports',
    ].map((key) => client.invalidateQueries({ queryKey: [key] })),
  );
}

export type OperationInput = Record<string, unknown> & { type: string };

/** Saves, asking first when a wallet would go below zero. Null means the user said no. */
export async function saveOperation(
  input: OperationInput,
  editing?: Operation,
): Promise<Operation | null> {
  return askingFirst(async (accept_negative) => {
    const { data } = await (editing
      ? http.put<{ data: Operation }>(`/operations/${editing.id}`, {
          ...input,
          version: editing.version,
          accept_negative,
        })
      : http.post<{ data: Operation }>('/operations', { ...input, accept_negative }));
    return data.data;
  });
}

/** Runs a save, and again with consent if it would take a wallet below zero. Null means the user said no. */
export async function askingFirst<T>(
  send: (accept_negative: boolean) => Promise<T>,
): Promise<T | null> {
  try {
    return await send(false);
  } catch (error) {
    const body = errorBody(error) as { kind?: string; warnings?: string[] };
    if (!(error instanceof AxiosError) || body.kind !== 'negative_balance') throw error;
    const yes = await confirm({
      title: ar.entry.negativeTitle,
      lines: body.warnings ?? [],
      action: ar.common.continueAnyway,
    });
    return yes ? send(true) : null;
  }
}

/** Delete with an undo in the toast. */
export function useDelete() {
  const client = useQueryClient();

  return async (operation: Pick<Operation, 'id' | 'version'>) => {
    try {
      await http.delete(`/operations/${operation.id}`, { params: { version: operation.version } });
      await refresh(client);
      toast.success(ar.common.deleted, {
        action: {
          label: ar.common.undo,
          onClick: () =>
            void http
              .post(`/operations/${operation.id}/restore`)
              .then(() => refresh(client))
              .then(() => toast.success(ar.common.restored))
              .catch((error: unknown) => toast.error(errorMessage(error))),
        },
      });
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
  };
}

export function useWealth() {
  return useQuery({
    queryKey: ['wealth'],
    queryFn: async () => (await http.get<{ data: Wealth }>('/wealth')).data.data,
  });
}

export function useZakat() {
  return useQuery({
    queryKey: ['zakat'],
    queryFn: async () => (await http.get<{ data: Zakat }>('/zakat')).data.data,
  });
}

export function useSetup() {
  return useQuery({
    queryKey: ['setup'],
    queryFn: async () => (await http.get<{ data: Setup }>('/setup')).data.data,
  });
}

export function usePrices() {
  return useQuery({
    queryKey: ['prices'],
    queryFn: async () => (await http.get<{ data: Prices }>('/prices')).data.data,
  });
}

export function useStatement(accountId: number) {
  return useQuery({
    queryKey: ['statement', accountId],
    queryFn: async () => (await http.get<Statement>(`/accounts/${accountId}/statement`)).data,
  });
}
