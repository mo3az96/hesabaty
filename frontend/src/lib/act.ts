import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from './api';
import { refresh } from './refresh';

/** Runs one save at a time, reloads what it changed, and shows what went wrong. */
export function useAct() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);

  /** True when it was saved. */
  const act = async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    try {
      await work();
      await refresh(client);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { act, busy };
}
