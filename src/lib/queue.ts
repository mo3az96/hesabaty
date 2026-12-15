// طابور الكتابة: لو مفيش نت، العمليات بتتحفظ على الموبايل وبتترفع أول ما النت يرجع.
import { API } from './api';

export type WriteOp = 'appendRows' | 'updateRow' | 'deleteRow' | 'replaceRows' | 'replaceWhere' | 'setRange';
export interface QueuedOp { id: string; op: WriteOp; args: unknown[]; t: number }

const KEY = 'hesabaty_queue';
type Api = typeof API;
let listeners: ((n: number) => void)[] = [];
export const onQueueChange = (fn: (n: number) => void) => { listeners.push(fn); return () => { listeners = listeners.filter(x => x !== fn); }; };

export function loadQueue(): QueuedOp[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function saveQueue(q: QueuedOp[]) {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* ignore */ }
  listeners.forEach(fn => fn(q.length));
}
export const queueSize = () => loadQueue().length;

/** أخطاء الشبكة (مش أخطاء من Google) */
export const isNetworkError = (e: unknown) => e instanceof TypeError || (typeof navigator !== 'undefined' && navigator.onLine === false);
const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

/** بينفّذ الكتابة، ولو مفيش نت بيحطها في الطابور وبيرجع queued: true */
export async function write(api: Api, op: WriteOp, ...args: unknown[]): Promise<{ queued: boolean }> {
  const enqueue = () => { const q = loadQueue(); q.push({ id: Math.random().toString(36).slice(2), op, args, t: Date.now() }); saveQueue(q); return { queued: true }; };
  if (!isOnline() || loadQueue().length) return enqueue(); // لو فيه حاجات مستنية، نحافظ على الترتيب
  try {
    await (api[op] as (...a: unknown[]) => Promise<unknown>)(...args);
    return { queued: false };
  } catch (e) {
    if (isNetworkError(e)) return enqueue();
    throw e;
  }
}

/** بيرفع اللي في الطابور بالترتيب. بيرجع عدد اللي اترفع، والأخطاء اللي مش من الشبكة */
export async function flush(api: Api): Promise<{ done: number; failed: string[] }> {
  let q = loadQueue(), done = 0;
  const failed: string[] = [];
  while (q.length) {
    const item = q[0];
    try {
      await (api[item.op] as (...a: unknown[]) => Promise<unknown>)(...item.args);
      done++;
    } catch (e) {
      if (isNetworkError(e)) break; // لسه مفيش نت، نسيب الباقي
      failed.push((e as Error).message); // خطأ تاني (مثلاً العنصر اتمسح): نشيله عشان ميوقفش الطابور
    }
    q = loadQueue().slice(1);
    saveQueue(q);
  }
  return { done, failed };
}
export const clearQueue = () => saveQueue([]);
