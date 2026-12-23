import { useSyncExternalStore } from 'react';

/** Whether the server was reachable the last time it was tried. More reliable than the phone's own opinion. */
let online = typeof navigator === 'undefined' || navigator.onLine !== false;
const listeners = new Set<(online: boolean) => void>();

export const isOnline = () => online;

export function setOnline(next: boolean) {
  if (next === online) return;
  online = next;
  listeners.forEach((listener) => listener(next));
}

export function onConnection(listener: (online: boolean) => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOnline(): boolean {
  return useSyncExternalStore(onConnection, isOnline);
}
