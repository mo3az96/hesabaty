import { useSyncExternalStore } from 'react';

import { change, read } from './db';

/** An operation recorded on the phone that the server has not confirmed. */
export interface Outgoing {
  uuid: string;
  /** Sent in this order. */
  order: number;
  input: Record<string, unknown> & { type: string };
  accept_negative: boolean;
  /** Changed after a first attempt, which may have reached the server without us hearing about it. */
  changed: boolean;
  /** `review`: the server refused it, and I decide what to do. */
  state: 'waiting' | 'review';
  problem?: string;
  /** Only my consent is missing. */
  negative?: boolean;
  /** Failures of the server itself. */
  failures: number;
}

const none: Outgoing[] = [];
let items = none;
const listeners = new Set<() => void>();
// Another tab may add or send something.
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('outbox');
channel?.addEventListener('message', () => void loadOutbox());

export async function loadOutbox(): Promise<Outgoing[]> {
  const all = await read<Outgoing[]>('outbox', (store) => store.getAll());
  items = all.sort((a, b) => a.order - b.order);
  listeners.forEach((listener) => listener());
  return items;
}

async function changed() {
  channel?.postMessage(null);
  await loadOutbox();
}

export async function put(item: Outgoing): Promise<void> {
  await change('outbox', (store) => store.put(item));
  await changed();
}

export async function drop(uuid: string): Promise<void> {
  await change('outbox', (store) => store.delete(uuid));
  await changed();
}

export async function add(input: Outgoing['input'], uuid: string): Promise<Outgoing> {
  const last = (await loadOutbox()).at(-1)?.order ?? 0;
  const item: Outgoing = {
    uuid,
    order: Math.max(last + 1, Date.now()),
    input,
    accept_negative: false,
    changed: false,
    state: 'waiting',
    failures: 0,
  };
  await put(item);
  // Asks the browser not to clear this under pressure. It may say no.
  void navigator.storage?.persist?.().catch(() => false);
  return item;
}

export async function clearOutbox(): Promise<void> {
  await change('outbox', (store) => store.clear());
  await changed();
}

export function useOutbox(): Outgoing[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => items,
  );
}
