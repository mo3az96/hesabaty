// Service worker بسيط: بيخزّن ملفات الأبلكيشن عشان يفتح بسرعة ومن غير نت.
// البيانات نفسها مش بتتخزّن هنا (بتتخزّن في localStorage من الأبلكيشن).
const CACHE = 'hesabaty-shell-v1';
self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!same && !fonts) return; // متخزّنش أي حاجة من Google APIs
  if (req.mode === 'navigate') {
    // الصفحة: من النت الأول، ولو مفيش نت من الكاش
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); return r; }).catch(() => caches.match(req)));
    return;
  }
  // الملفات (أسماؤها فيها hash): من الكاش الأول
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); }
    return r;
  })));
});
