// تسجيل الدخول بحساب Google (Google Identity Services - token model)
import { CLIENT_ID, SCOPES } from './config';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { google?: any } }

const KEY = 'hesabaty_token';
interface Tok { access: string; exp: number }
let tok: Tok | null = null;
let client: any = null;
let pending: Promise<string> | null = null;

/** الـ UI بيسجل هنا عشان يعرض شاشة الدخول */
type LoginUI = { show: (onClick: () => void) => void; hide: () => void; error: (m: string) => void };
let ui: LoginUI = { show: () => {}, hide: () => {}, error: () => {} };
export const setLoginUI = (u: LoginUI) => { ui = u; };

function readSaved(): Tok | null {
  try { const t = JSON.parse(localStorage.getItem(KEY) || 'null'); if (t && t.exp > Date.now()) return t; } catch { /* ignore */ }
  return null;
}
export const hasValidToken = () => !!((tok && tok.exp > Date.now()) || readSaved());

export function invalidate() {
  tok = null;
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
export function signOut() {
  const t = tok || readSaved();
  invalidate();
  if (t && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(t.access, () => {});
}

function gisReady(): Promise<void> {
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
  client = window.google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPES, callback: () => {} });
}

/** بيرجع access token صالح، ولو مفيش بيطلب من المستخدم يسجل دخول */
export function getToken(): Promise<string> {
  tok = tok && tok.exp > Date.now() ? tok : readSaved();
  if (tok) return Promise.resolve(tok.access);
  if (pending) return pending;
  pending = new Promise<string>((resolve) => {
    ui.show(() => {
      if (!client) { ui.error('لسه بنحمّل تسجيل الدخول، جرّب كمان ثانية'); initAuth().catch(e => ui.error(e.message)); return; }
      client.callback = (r: any) => {
        if (r.error) { ui.error('الدخول ماتمش: ' + (r.error_description || r.error)); return; }
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(' '))) { ui.error('لازم توافق على كل الصلاحيات عشان الأبلكيشن يشتغل'); return; }
        tok = { access: r.access_token, exp: Date.now() + (Number(r.expires_in || 3600) - 120) * 1000 };
        try { localStorage.setItem(KEY, JSON.stringify(tok)); } catch { /* ignore */ }
        ui.hide();
        pending = null;
        resolve(tok.access);
      };
      client.error_callback = (e: any) => ui.error(e && e.type === 'popup_closed' ? 'نافذة الدخول اتقفلت، دوس تاني' : 'حصلت مشكلة في الدخول: ' + ((e && (e.message || e.type)) || ''));
      client.requestAccessToken({ prompt: '' });
    });
  });
  return pending;
}
