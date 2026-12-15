// أدوات التنسيق والتواريخ (كل التواريخ نصوص yyyy-mm-dd بالتوقيت المحلي)
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const fmt = (n: unknown) => nf.format(Math.round((Number(n) || 0) * 100) / 100);
export const money = (n: unknown) => fmt(n) + ' ج.م';
export const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const today = () => ymd(new Date());
export const stamp = () => { const d = new Date(); return ymd(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
export const parseD = (s: string) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d || 1); };
export const addDays = (s: string, n: number) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
export const curMonth = () => today().slice(0, 7);
export const addMonths = (key: string, n: number) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
export const monthDiff = (a: string, b: string) => { const [y1, m1] = a.split('-').map(Number); const [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
export const toNum = (v: unknown): number => {
  const s = String(v ?? '').replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[,،\s]/g, '').replace('٫', '.');
  const n = Number(s);
  return isFinite(n) ? n : 0;
};
export const str = (v: unknown) => (v == null ? '' : String(v));
const LOC = 'ar-EG-u-nu-latn';
export const monthName = (key: string) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LOC, { month: 'long', year: 'numeric' }); };
export const monthShort = (key: string) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LOC, { month: 'long' }); };
export const monthAbbr = (key: string) => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LOC, { month: 'short' }); };
export const dayName = (ds: string) => parseD(ds).toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = (ds: string) => parseD(ds).toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'short' });
export const longDate = (d: Date) => d.toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' });
export const norm = (s: unknown) => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
export const uid = (p: string) => p + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
/** متخليش النص يتقري كمعادلة في الشيت */
export const clean = <T,>(v: T): T => (typeof v === 'string' && /^[=+@]/.test(v) ? ("'" + v) as T : v);

/* التاريخ الهجري */
export function islamicParts(d: Date): { d: number; m: number; y: number } | null {
  for (const cal of ['islamic-umalqura', 'islamic']) {
    try {
      const p = new Intl.DateTimeFormat('en-u-ca-' + cal, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
      const g = (t: string) => parseInt((p.find(x => x.type === t) || { value: '' }).value, 10);
      const r = { d: g('day'), m: g('month'), y: g('year') || g('relatedYear') };
      if (r.d && r.m && r.y) return r;
    } catch { /* try next */ }
  }
  return null;
}
export function hijriText(d: Date) {
  try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch { return ''; }
}
export function nextRamadan(from: Date): { date: Date; days: number } | 'now' | null {
  const h = islamicParts(from);
  if (!h) return null;
  if (h.m === 9) return 'now';
  for (let i = 1; i < 400; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i), p = islamicParts(d);
    if (p && p.m === 9 && p.d === 1) return { date: d, days: i };
  }
  return null;
}
