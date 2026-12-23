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

/** What else can be done about wallets that are short of money, instead of going below zero. */
export type Instead = (
  short: { account_id: number; amount: string }[],
) => { action: string; run: () => Promise<void> } | undefined;

/** Saves, asking first when a wallet would go below zero. Null means the user said no, or did something else about it. */
export async function saveOperation(
  input: OperationInput,
  editing?: Operation,
  instead?: Instead,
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
  }, instead);
}

const questions = {
  negative_balance: { title: ar.entry.negativeTitle, action: ar.common.continueAnyway },
  second_salary: { title: ar.payday.secondTitle, action: ar.payday.saveSecond },
};

/**
 * Runs a save, and again with consent when the server asks: about a wallet going below zero, or a month's second salary.
 * Null means the user said no.
 */
export async function askingFirst<T>(
  send: (accept_negative: boolean, accept_second_salary: boolean) => Promise<T>,
  instead?: Instead,
): Promise<T | null> {
  const accepted = { negative_balance: false, second_salary: false };
  for (;;) {
    try {
      return await send(accepted.negative_balance, accepted.second_salary);
    } catch (error) {
      const body = errorBody(error) as {
        kind?: string;
        warnings?: string[];
        short?: Parameters<Instead>[0];
      };
      const kind = body.kind as keyof typeof questions;
      // Asked once each: what is refused after a yes is an error.
      if (!(error instanceof AxiosError) || !(kind in questions) || accepted[kind]) throw error;
      const other = kind === 'negative_balance' ? instead?.(body.short ?? []) : undefined;
      const answer = await confirm({
        ...questions[kind],
        lines: body.warnings ?? [],
        other: other?.action,
      });
      if (answer === 'other') await other?.run();
      if (answer !== true) return null;
      accepted[kind] = true;
    }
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
