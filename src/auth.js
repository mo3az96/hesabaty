// تسجيل الدخول بحساب Google (Google Identity Services - token model)
import { CLIENT_ID, SCOPES } from './config.js';

const KEY = 'hesabaty_token';
let tok = null;
let client = null;
let pending = null;

const $ = id => document.getElementById(id);

function readSaved() {
  try {
    const t = JSON.parse(localStorage.getItem(KEY));
    if (t && t.exp > Date.now()) return t;
  } catch (e) { /* ignore */ }
  return null;
}

export function invalidate() {
  tok = null;
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}

export function signOut() {
  const t = tok || readSaved();
  invalidate();
  if (t && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(t.access, () => {});
}

function gisReady() {
  return new Promise((res, rej) => {
    const start = Date.now();
    const check = () => {
      if (window.google?.accounts?.oauth2) return res();
      if (Date.now() - start > 15000) return rej(new Error('مش قادر أحمّل تسجيل الدخول من Google، اتأكد من النت'));
      setTimeout(check, 60);
    };
    check();
  });
}

/** لازم يتنادى بدري عشان ضغطة الزرار تفتح نافذة الدخول على طول من غير ما المتصفح يمنعها */
export async function initAuth() {
  await gisReady();
  client = google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPES, callback: () => {} });
}

function showLogin(onClick) {
  const box = $('login');
  box.hidden = false;
  $('loginErr').textContent = '';
  $('loginBtn').onclick = onClick;
}
function hideLogin() { $('login').hidden = true; }

/** بيرجع access token صالح، ولو مفيش بيطلب من المستخدم يسجل دخول */
export function getToken() {
  tok = (tok && tok.exp > Date.now()) ? tok : readSaved();
  if (tok) return Promise.resolve(tok.access);
  if (pending) return pending;
  pending = new Promise((resolve) => {
    showLogin(() => {
      if (!client) { $('loginErr').textContent = 'لسه بنحمّل تسجيل الدخول، جرّب كمان ثانية'; initAuth().catch(e => $('loginErr').textContent = e.message); return; }
      client.callback = (r) => {
        if (r.error) { $('loginErr').textContent = 'الدخول ماتمش: ' + (r.error_description || r.error); return; }
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(' '))) {
          $('loginErr').textContent = 'لازم توافق على كل الصلاحيات عشان الأبلكيشن يشتغل';
          return;
        }
        tok = { access: r.access_token, exp: Date.now() + (Number(r.expires_in || 3600) - 120) * 1000 };
        try { localStorage.setItem(KEY, JSON.stringify(tok)); } catch (e) { /* ignore */ }
        hideLogin();
        pending = null;
        resolve(tok.access);
      };
      client.error_callback = (e) => {
        $('loginErr').textContent = e && e.type === 'popup_closed' ? 'نافذة الدخول اتقفلت، دوس تاني' : 'حصلت مشكلة في الدخول: ' + ((e && (e.message || e.type)) || '');
      };
      client.requestAccessToken({ prompt: '' });
    });
  });
  return pending;
}
