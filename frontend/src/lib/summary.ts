import { useQuery } from '@tanstack/react-query';

import { http } from './api';
import type { Summary } from './types';

export function useSummary() {
  return useQuery({
    queryKey: ['summary'],
    queryFn: async () => (await http.get<{ data: Summary }>('/summary')).data.data,
  });
}
