// الحالة العامة للأبلكيشن: البيانات، الكتابة (مع طابور النت)، الكاش، والنسخ الاحتياطي
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { API, createBackup } from './lib/api';
import { emptyData, mapZakat, parseData, SETTINGS_CELLS, SH, ZAKAT_RANGES, ZAKAT_SHEET } from './lib/sheets';
import { flush, onQueueChange, queueSize, write, type WriteOp } from './lib/queue';
import { today } from './lib/format';
import type { Data, Prices } from './lib/types';

const CACHE_KEY = 'hesabaty_cache_v3';
const BACKUP_EVERY_DAYS = 7;

interface Toast { msg: string; err?: boolean; id: number }
export interface Store {
  d: Data;
  ready: boolean;
  setD: (fn: (d: Data) => Data) => void;
  /** كتابة في الشيت (أو الطابور لو مفيش نت) */
  w: (op: WriteOp, ...args: unknown[]) => Promise<void>;
  toast: (msg: string, err?: boolean) => void;
  toastState: Toast | null;
  sheet: ReactNode | null;
  openSheet: (n: ReactNode) => void;
  closeSheet: () => void;
  reload: (silent?: boolean) => Promise<void>;
  refreshZakat: () => Promise<void>;
  /** أسعار الحاسبة (ممكن تتغير من غير ما تتحفظ) */
  calc: Prices | null;
  setCalc: (p: Prices | null) => void;
  prices: Prices;
  queueN: number;
  online: boolean;
  bootMsg: string;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error('no store'); return s; };

function readCache(): Data | null {
  try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && c.tx ? { ...emptyData(), ...c } : null; } catch { return null; }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const cached = useRef(readCache());
  const [d, setDRaw] = useState<Data>(cached.current || emptyData());
  const [ready, setReady] = useState(!!cached.current);
  const [toastState, setToast] = useState<Toast | null>(null);
  const [sheet, setSheet] = useState<ReactNode | null>(null);
  const [calc, setCalc] = useState<Prices | null>(null);
  const [queueN, setQueueN] = useState(queueSize());
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [bootMsg, setBootMsg] = useState('بقرا البيانات من الشيت...');
  const loading = useRef(false);

  const setD = useCallback((fn: (d: Data) => Data) => setDRaw(prev => fn(prev)), []);
  useEffect(() => { if (ready) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch { /* ignore */ } } }, [d, ready]);
  useEffect(() => onQueueChange(setQueueN), []);

  const toast = useCallback((msg: string, err?: boolean) => setToast({ msg, err, id: Date.now() }), []);
  useEffect(() => { if (!toastState) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t); }, [toastState]);

  const w = useCallback(async (op: WriteOp, ...args: unknown[]) => {
    const r = await write(API, op, ...args);
    if (r.queued) toast('📴 اتحفظ على الموبايل، وهيترفع أول ما النت يرجع');
  }, [toast]);

  const readZakat = async () => { const [v, log] = await API.readRanges(ZAKAT_RANGES); return mapZakat(v, log); };
  const refreshZakat = useCallback(async () => {
    if (!navigator.onLine || queueSize()) return;
    try { const z = await readZakat(); setD(x => ({ ...x, zakat: z })); } catch { /* ignore */ }
  }, [setD]);

  const maybeBackup = useCallback(async (data: Data) => {
    const last = data.settings.lastBackup;
    const age = last ? (Date.now() - new Date(last + 'T00:00:00').getTime()) / 864e5 : Infinity;
    if (age < BACKUP_EVERY_DAYS) return;
    try {
      await createBackup([...Object.values(SH), ZAKAT_SHEET], `Hesabaty Backup ${today()}`);
      await API.setRange(SETTINGS_CELLS.lastBackup, [[today()]]);
      setD(x => ({ ...x, settings: { ...x.settings, lastBackup: today() } }));
    } catch (e) { console.warn('backup failed', e); }
  }, [setD]);

  const reload = useCallback(async (silent?: boolean) => {
    if (loading.current) return;
    if (!navigator.onLine) { if (silent) toast('📴 مفيش نت، بتشوف آخر بيانات اتحفظت', true); if (!cached.current) setBootMsg('📴 مفيش نت ومفيش بيانات محفوظة لسه'); return; }
    loading.current = true;
    const slow = setTimeout(() => setBootMsg('Google لسه مردش بعد 25 ثانية. اتأكد من النت'), 25000);
    try {
      if (queueSize()) {
        const r = await flush(API);
        if (r.done) toast(`☁️ اترفع ${r.done} حاجة كانت مستنية`);
        if (r.failed.length) toast('⚠️ ' + r.failed.length + ' حاجة مااترفعتش: ' + r.failed[0], true);
        if (queueSize()) return; // لسه فيه حاجات مستنية، منحمّلش عشان منمسحش التعديلات اللي على الموبايل
      }
      const [raw, z] = await Promise.all([API.readSheets(Object.values(SH)), readZakat()]);
      const data = parseData(raw, z);
      setDRaw(data); setReady(true); cached.current = data;
      if (silent) toast('اتحدّث ✓');
      maybeBackup(data);
    } catch (e) {
      const m = (e as Error).message;
      if (cached.current) toast('مش قادر أحدّث البيانات: ' + m, true); else setBootMsg('⚠️ مش قادر أحمّل البيانات: ' + m);
    } finally { clearTimeout(slow); loading.current = false; }
  }, [toast, maybeBackup]);

  useEffect(() => {
    reload();
    const on = () => { setOnline(true); reload(); };
    const off = () => setOnline(false);
    const vis = () => { if (document.visibilityState === 'visible') reload(); };
    window.addEventListener('online', on); window.addEventListener('offline', off);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); document.removeEventListener('visibilitychange', vis); };
  }, [reload]);

  const prices = useMemo(() => calc || { usd: d.settings.usd, gold24: d.settings.gold24 }, [calc, d.settings.usd, d.settings.gold24]);
  const value: Store = {
    d, ready, setD, w, toast, toastState, sheet, openSheet: setSheet, closeSheet: () => setSheet(null),
    reload, refreshZakat, calc, setCalc, prices, queueN, online, bootMsg
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
