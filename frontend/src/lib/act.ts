import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorBody, errorMessage } from './api';
import { refresh } from './data';

/** Runs one save at a time, reloads what it changed, and shows what went wrong. */
export function useAct() {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  /** True when it was saved. A null result means the user changed their mind. */
  const act = async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setErrors({});
    try {
      if ((await work()) === null) return false;
      await refresh(client);
      return true;
    } catch (error) {
      setErrors(errorBody(error).errors ?? {});
      toast.error(errorMessage(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { act, busy, errors };
}
