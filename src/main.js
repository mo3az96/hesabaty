import './styles.css';
import { initAuth } from './auth.js';
import { start, logout } from './app.js';

window.bootMsg = (m) => {
  const el = document.querySelector('#loader .muted');
  if (el) { el.textContent = m; el.style.maxWidth = '320px'; el.style.margin = '0 auto'; el.style.lineHeight = '1.8'; }
};
window.addEventListener('error', (e) => window.bootMsg('⚠️ خطأ في الصفحة: ' + e.message));
window.addEventListener('unhandledrejection', (e) => window.bootMsg('⚠️ ' + ((e.reason && e.reason.message) || e.reason)));

document.getElementById('logoutBtn').onclick = logout;
initAuth().catch((e) => { document.getElementById('loginErr').textContent = e.message; });
start();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {}));
}
