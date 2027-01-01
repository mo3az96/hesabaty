import { useSyncExternalStore } from 'react';

import type { Line, NewLine } from '@/lib/types';

import { change, read } from './db';

/** A line written on the phone that the server has not confirmed. */
export interface Outgoing {
  uuid: string;
  /** Sent in this order. */
  order: number;
  line: NewLine;
  /** `review`: the server refused it, and I decide what to do. */
  state: 'waiting' | 'review';
  problem?: string;
  /** Failures of the server itself. */
  failures: number;
  /** An attempt went wrong without an answer, so the server may have it. */
  unsure?: boolean;
  /** Taken back while `unsure`: it is sent, then deleted there. */
  undone?: boolean;
}

/** As lines of the notebook. */
export const onPhone = (outbox: Outgoing[]): Line[] =>
  outbox.filter((item) => !item.undone).map(({ line }) => ({ ...line, version: 1, waiting: true }));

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

export async function add(line: NewLine): Promise<void> {
  const last = (await loadOutbox()).at(-1)?.order ?? 0;
  const item: Outgoing = {
    uuid: line.uuid,
    order: Math.max(last + 1, Date.now()),
    line,
    state: 'waiting',
    failures: 0,
  };
  await put(item);
  // Asks the browser not to clear this under pressure. It may say no.
  void navigator.storage?.persist?.().catch(() => false);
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
