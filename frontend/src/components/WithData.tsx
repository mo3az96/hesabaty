import type { ReactNode } from 'react';

import { useBootstrap } from '@/lib/data';
import type { Bootstrap } from '@/lib/types';

import { Failed, Loading } from './States';

/** Waits for the accounts and lists that nearly every screen needs. */
export function WithData({ children }: { children: (data: Bootstrap) => ReactNode }) {
  const { data, error, refetch } = useBootstrap();
  if (data) return children(data);
  return error ? <Failed error={error} onRetry={() => void refetch()} /> : <Loading />;
}
