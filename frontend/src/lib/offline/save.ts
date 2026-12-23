import { toast } from 'sonner';

import { ar } from '@/i18n/ar';
import { type Instead, type OperationInput, saveOperation, useDelete } from '@/lib/data';
import type { Operation } from '@/lib/types';

import { isOnline } from './connection';
import { add, loadOutbox, type Outgoing } from './outbox';
import { discard, sync, verdict } from './sync';

/** What can be recorded without a connection. Everything else needs an answer from the server first. */
const QUEUED = ['expense', 'income', 'house_expense', 'transfer'];

export type Saved = { operation: Operation } | { queued: Outgoing };

/** Saves on the server, or on the phone until the server can be reached. Null means I changed my mind. */
export async function saveOrQueue(
  input: OperationInput & { uuid: string },
  instead?: Instead,
): Promise<Saved | null> {
  const queue = async (): Promise<Saved> => {
    const { uuid, ...rest } = input;
    const queued = await add(rest as OperationInput, uuid);
    void sync();
    return { queued };
  };
  const canWait = QUEUED.includes(input.type);
  // Behind what is already waiting, to keep the order.
  if (canWait && (!isOnline() || (await loadOutbox()).some((i) => i.state === 'waiting')))
    return queue();
  try {
    const operation = await saveOperation(input, undefined, instead);
    return operation && { operation };
  } catch (error) {
    if (canWait && verdict(error) !== 'refused') return queue();
    throw error;
  }
}

/** Takes back what was just saved, wherever it is by now. */
export function useUndo() {
  const remove = useDelete();
  return async (saved: Saved) => {
    if ('operation' in saved) return remove(saved.operation);
    if (await discard(saved.queued.uuid)) toast.success(ar.common.deleted);
    else toast.info(ar.outbox.sentGone);
  };
}
