// حسابات صافية (من غير UI ولا API) عشان تتختبر بسهولة
import type { Asset, Contributor, Data, Debt, Fixed, HouseEntry, Jamiya, Payment, Prices, Saving, Tx, WeekAnchor } from './types';
import { addDays, addMonths, monthDiff, norm, parseD } from './format';

/* ---------- الشهر ---------- */
export function monthTotals(tx: Tx[], key: string) {
  let inc = 0, exp = 0, fixed = 0;
  for (const t of tx) {
    if (!t.date.startsWith(key)) continue;
    if (t.type === 'دخل') inc += t.amount;
    else { exp += t.amount; if (t.cat === 'ثابت') fixed += t.amount; }
  }
  return { inc, exp, fixed, net: inc - exp };
}
export const fixedPaid = (tx: Tx[], f: Pick<Fixed, 'name'>, key: string) =>
  tx.find(t => t.cat === 'ثابت' && t.desc === f.name && t.date.startsWith(key));

/* ---------- أسابيع البيت ---------- */
export interface Week { start: string; end: string; anchor: string }
export function weekOf(weeks: WeekAnchor[], dateStr: string): Week {
  const an = weeks.map(w => w.start).filter(Boolean).sort();
  const a = an.filter(x => x <= dateStr).pop() || dateStr.slice(0, 8) + '01';
  const diff = Math.round((parseD(dateStr).getTime() - parseD(a).getTime()) / 864e5);
  const start = addDays(a, Math.floor(diff / 7) * 7);
  let end = addDays(start, 6);
  const nextA = an.find(x => x > start);
  if (nextA && nextA <= end) end = addDays(nextA, -1);
  return { start, end, anchor: a };
}
export const houseIn = (house: HouseEntry[], from: string, to: string) => house.filter(h => h.date >= from && h.date <= to);
export const fundBalance = (house: HouseEntry[]) => house.reduce((s, h) => s + (h.kind === 'مساهمة' ? h.amount : -h.amount), 0);
export const contribPaid = (house: HouseEntry[], c: Pick<Contributor, 'name'>, mk: string) =>
  house.find(h => h.kind === 'مساهمة' && h.who === c.name && h.date.startsWith(mk));

/* ---------- الديون ---------- */
export const debtPaid = (d: Debt, payments: Payment[]) => payments.filter(p => p.debtId === d.id).reduce((s, p) => s + p.amount, 0);
export const debtRemaining = (d: Debt, payments: Payment[]) => Math.round((d.amount - debtPaid(d, payments)) * 100) / 100;
export function debtTotals(debts: Debt[], payments: Payment[], usd: number) {
  let mine = 0, owe = 0;
  for (const d of debts) {
    const r = debtRemaining(d, payments), v = d.currency === 'دولار' ? r * (usd || 0) : r;
    if (d.dir === 'ليا') mine += v; else owe += v;
  }
  return { mine, owe };
}

/* ---------- الدهب والمدخرات ---------- */
export const g24 = (s: Pick<Saving, 'qty' | 'karat'>) => s.qty * (Number(s.karat) || 21) / 24;
export interface GoldGroup { rows: Saving[]; date: string; g24: number; cost: number; sell: boolean }
export function goldGroups(savings: Saving[]): GoldGroup[] {
  const m = new Map<string, Saving[]>();
  for (const s of savings) { if (s.type !== 'دهب') continue; const k = s.group || s.id; if (!m.has(k)) m.set(k, []); m.get(k)!.push(s); }
  return [...m.values()].map(rows => ({
    rows, date: rows[0].date, g24: rows.reduce((a, r) => a + g24(r), 0), cost: rows.reduce((a, r) => a + (r.cost || 0), 0), sell: rows[0].qty < 0
  })).sort((a, b) => b.date.localeCompare(a.date));
}
const assetValue = (a: Asset, usd: number) => (a.currency === 'دولار' ? a.value * (usd || 0) : a.value);

export interface NetWorth {
  egp: number; usd: number; gold: Record<string, number>; g24: number; usdVal: number; goldVal: number;
  land: number; biz: number; loans: number; debts: number; total: number; p: Prices;
}
export function netWorth(d: Pick<Data, 'savings' | 'assets' | 'debts' | 'payments'>, p: Prices): NetWorth {
  const t = { egp: 0, usd: 0, gold: {} as Record<string, number>, g24: 0 };
  for (const s of d.savings) {
    if (s.type === 'جنيه') t.egp += s.qty;
    else if (s.type === 'دولار') t.usd += s.qty;
    else { const k = String(Number(s.karat) || 21); t.gold[k] = (t.gold[k] || 0) + s.qty; t.g24 += g24(s); }
  }
  const usdVal = t.usd * (p.usd || 0), goldVal = t.g24 * (p.gold24 || 0);
  const land = d.assets.filter(a => a.type === 'أرض').reduce((s, a) => s + assetValue(a, p.usd), 0);
  const biz = d.assets.filter(a => a.type === 'بيزنس').reduce((s, a) => s + assetValue(a, p.usd), 0);
  const { mine: loans, owe: debts } = debtTotals(d.debts, d.payments, p.usd);
  return { ...t, usdVal, goldVal, land, biz, loans, debts, total: t.egp + usdVal + goldVal + land + biz + loans - debts, p };
}

/** البنود اللي بتتسجل في لقطة السنة */
export function snapshotItems(d: Data, p: Prices): [string, number, string][] {
  const fmt2 = (n: number) => String(Math.round(n * 100) / 100);
  const t = netWorth(d, p), items: [string, number, string][] = [['كاش', t.egp, '']];
  if (t.usd) items.push(['دولار', t.usdVal, `${fmt2(t.usd)} دولار بسعر ${fmt2(p.usd)}`]);
  if (t.g24) items.push(['دهب', t.goldVal, Object.entries(t.gold).map(([k, v]) => `${fmt2(v)} جم عيار ${k}`).join(' · ') + ` بسعر ${fmt2(p.gold24)}`]);
  for (const a of d.assets) items.push([a.name, assetValue(a, p.usd), a.currency === 'دولار' ? `${fmt2(a.value)} دولار` : '']);
  for (const x of d.debts) {
    const r = debtRemaining(x, d.payments); if (!r) continue;
    const v = x.currency === 'دولار' ? r * (p.usd || 0) : r;
    items.push([x.dir === 'ليا' ? `${x.name} (سلفة ليك)` : `${x.name} (دين عليك)`, x.dir === 'ليا' ? v : -v, x.currency === 'دولار' ? `${fmt2(r)} دولار` : '']);
  }
  return items;
}

/* ---------- الجمعيات ---------- */
export interface JamiyaStatus {
  end: string; turnMonth: string; payout: number; elapsed: number; paidCount: number; paidAmount: number;
  remainingMonths: number; monthsToTurn: number; state: 'upcoming' | 'due' | 'received' | 'finished'
}
export function jamiyaStatus(j: Jamiya, tx: Tx[], cm: string): JamiyaStatus {
  const end = addMonths(j.start, j.months - 1), turnMonth = addMonths(j.start, Math.max(1, j.turn) - 1);
  const elapsed = Math.min(j.months, Math.max(0, monthDiff(j.start, cm) + 1));
  let paidCount = elapsed;
  if (j.fixedName) {
    paidCount = 0;
    for (let i = 0; i < j.months; i++) if (fixedPaid(tx, { name: j.fixedName }, addMonths(j.start, i))) paidCount++;
  }
  const state = j.received ? (cm > end ? 'finished' : 'received') : cm >= turnMonth ? 'due' : 'upcoming';
  return {
    end, turnMonth, payout: j.monthly * j.months, elapsed, paidCount, paidAmount: paidCount * j.monthly,
    remainingMonths: Math.max(0, j.months - elapsed), monthsToTurn: Math.max(0, monthDiff(cm, turnMonth)), state
  };
}

/* ---------- البحث والـ autocomplete ---------- */
export interface Suggestion { label: string; count: number; date: string; amount?: number; person?: string; type?: string }
export function makeIndex(list: { desc: string; date: string; amount: number; person?: string; who?: string; type?: string }[], extra: Suggestion[] = []) {
  const m = new Map<string, Suggestion>();
  for (const t of list) {
    if (!t.desc) continue;
    const o = m.get(t.desc) || { label: t.desc, count: 0, date: '' };
    o.count++;
    if (t.date >= o.date) { o.date = t.date; o.amount = t.amount; o.person = t.person || t.who; o.type = t.type; }
    m.set(t.desc, o);
  }
  for (const x of extra) if (!m.has(x.label)) m.set(x.label, x);
  return [...m.values()];
}
export function rank(all: Suggestion[], q: string, limit = 7): Suggestion[] {
  const nq = norm(q);
  if (!nq) return [...all].sort((a, b) => b.count - a.count).slice(0, 6);
  return all.map(x => { const n = norm(x.label); return { x, s: n.startsWith(nq) ? 2 : n.includes(nq) ? 1 : 0 }; })
    .filter(o => o.s).sort((a, b) => b.s - a.s || b.x.count - a.x.count).slice(0, limit).map(o => o.x);
}
export const sortByDate = <T extends { date: string; id: string }>(l: T[]) => l.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
