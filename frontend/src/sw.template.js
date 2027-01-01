// Keeps the app's own files on the phone, so it opens at once and without a connection. API answers are never
// stored here. VERSION and FILES are filled in by the build.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
      .then(oldPages)
      // Not waited for: the page that loads waits for this worker.
      .then((pages) => pages.forEach((page) => void page.navigate('/').catch(() => undefined))),
  );
});

/** The accounting app, if it is open, cannot talk to this server. Its database goes when the notebook first opens. */
async function oldPages() {
  const stored = (await indexedDB.databases?.()) ?? [];
  return stored.some(({ name }) => name === 'hesabaty')
    ? self.clients.matchAll({ type: 'window' })
    : [];
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/sanctum/')) return;

  if (request.mode === 'navigate') {
    // The stored page, at once. A newer build installs in the background and the app then offers it.
    event.respondWith(caches.match('/app/index.html', MATCH).then((hit) => hit ?? fetch(request)));
    return;
  }
  event.respondWith(caches.match(request, MATCH).then((hit) => hit ?? fetch(request)));
});
