import { useSyncExternalStore } from 'react';

const HOUR = 3600_000;
let ready = false;
const listeners = new Set<() => void>();

/** Installs the service worker, and notices when a newer build has taken its place. */
export function startUpdates() {
  // Only the built app: in development a stored copy would hide changes.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const worker = navigator.serviceWorker;
  // The first installation is not an update.
  let installed = !!worker.controller;
  worker.addEventListener('controllerchange', () => {
    if (installed) {
      ready = true;
      listeners.forEach((listener) => listener());
    }
    installed = true;
  });
  window.addEventListener('load', () => {
    void worker.register('/sw.js').then((registration) => {
      // An installed app can stay open for days.
      let checked = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || Date.now() - checked < HOUR) return;
        checked = Date.now();
        void registration.update().catch(() => undefined);
      });
    });
  });
}

export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => ready,
  );
}
