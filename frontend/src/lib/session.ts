import { useQuery } from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { http } from './api';
import type { Session } from './types';

export const sessionKey = ['session'] as const;

export function useSessionQuery() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async (): Promise<Session | null> => {
      try {
        return (await http.get<{ data: Session }>('/auth/me')).data.data;
      } catch (error) {
        if (error instanceof AxiosError && error.response?.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
  });
}
