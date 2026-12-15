import { describe, expect, it } from 'vitest';
import { contribPaid, debtRemaining, debtTotals, fundBalance, goldGroups, jamiyaStatus, makeIndex, monthTotals, netWorth, rank, snapshotItems, weekOf } from '../src/lib/calc';
import { addMonths, monthDiff, toNum } from '../src/lib/format';
import { emptyData } from '../src/lib/sheets';
import type { Data, Debt, Jamiya, Saving, Tx } from '../src/lib/types';

const tx = (o: Partial<Tx>): Tx => ({ id: 'T' + Math.random(), date: '2026-12-01', type: 'مصروف', cat: 'عادي', desc: 'x', amount: 0, person: '', notes: '', ...o });
const sav = (o: Partial<Saving>): Saving => ({ id: 'S' + Math.random(), date: '2026-12-01', type: 'جنيه', action: 'إضافة', qty: 0, karat: '', place: '', desc: '', image: '', notes: '', cost: 0, group: '', ...o });

describe('format', () => {
  it('toNum بيفهم الأرقام العربي والفواصل', () => {
    expect(toNum('١٢٬٥')).toBe(0); // ٬ مش فاصلة عشرية
    expect(toNum('١٢٣')).toBe(123);
    expect(toNum('1,250.5')).toBe(1250.5);
    expect(toNum('3٫5')).toBe(3.5);
    expect(toNum('abc')).toBe(0);
  });
  it('الشهور', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(monthDiff('2026-11', '2027-02')).toBe(3);
  });
});

describe('monthTotals', () => {
  it('بيجمع الدخل والمصروف والثوابت للشهر بس', () => {
    const list = [tx({ type: 'دخل', amount: 27000 }), tx({ amount: 1000, cat: 'ثابت' }), tx({ amount: 600 }), tx({ amount: 999, date: '2026-11-30' })];
    expect(monthTotals(list, '2026-12')).toEqual({ inc: 27000, exp: 1600, fixed: 1000, net: 25400 });
  });
});

describe('أسابيع البيت', () => {
  const weeks = [{ start: '2026-12-01', notes: '' }];
  it('الأسبوع بيبدأ من يوم البداية وكل 7 أيام', () => {
    expect(weekOf(weeks, '2026-12-15')).toMatchObject({ start: '2026-12-15', end: '2026-12-21' });
    expect(weekOf(weeks, '2026-12-14')).toMatchObject({ start: '2026-12-08', end: '2026-12-14' });
  });
  it('بداية جديدة بتقص الأسبوع اللي قبلها', () => {
    const w2 = [...weeks, { start: '2027-01-02', notes: '' }];
    expect(weekOf(w2, '2026-12-30')).toMatchObject({ start: '2026-12-29', end: '2027-01-01' });
    expect(weekOf(w2, '2027-01-03')).toMatchObject({ start: '2027-01-02', end: '2027-01-08' });
  });
  it('من غير أي بداية بيبدأ من أول الشهر', () => {
    expect(weekOf([], '2026-12-10')).toMatchObject({ start: '2026-12-08', anchor: '2026-12-01' });
  });
  it('رصيد الصندوق والمساهمات', () => {
    const house = [
      { id: 'H1', date: '2026-12-01', kind: 'مساهمة' as const, desc: '', amount: 5500, who: 'oldman 1', notes: '' },
      { id: 'H2', date: '2026-12-02', kind: 'مصروف' as const, desc: 'خضار', amount: 350, who: '', notes: '' }
    ];
    expect(fundBalance(house)).toBe(5150);
    expect(contribPaid(house, { name: 'oldman 1' }, '2026-12')?.id).toBe('H1');
    expect(contribPaid(house, { name: 'oldman 1' }, '2027-01')).toBeUndefined();
  });
});

describe('الدهب وصافي الثروة', () => {
  const savings = [
    sav({ type: 'دهب', qty: 5, karat: 24, cost: 115000, group: 'G1', date: '2025-08-19' }),
    sav({ type: 'دهب', qty: 8, karat: 21, group: 'G1', date: '2025-08-19' }),
    sav({ type: 'دهب', qty: 10, karat: 24, cost: 108000, group: 'G2', date: '2026-11-04' }),
    sav({ type: 'دولار', qty: 2208.13 }), sav({ type: 'جنيه', qty: 200 })
  ];
  it('بيجمع قطع كل دفعة شراء', () => {
    const g = goldGroups(savings);
    expect(g.map(x => x.cost)).toEqual([108000, 115000]); // الأحدث الأول
    expect(g[1].g24).toBeCloseTo(5 + 8 * 21 / 24);
  });
  it('صافي الثروة بيجمع كل حاجة وبيطرح الديون', () => {
    const debts: Debt[] = [
      { id: 'D1', date: '', dir: 'ليا', name: 'مصطفى', amount: 10000, currency: 'جنيه', notes: '' },
      { id: 'D2', date: '', dir: 'ليا', name: 'تسنيم', amount: 719.22, currency: 'دولار', notes: '' },
      { id: 'D3', date: '', dir: 'عليا', name: 'دهب', amount: 16000, currency: 'جنيه', notes: '' }
    ];
    const payments = [{ id: 'P1', debtId: 'D3', date: '', amount: 6000, notes: '' }];
    const assets = [{ id: 'A1', name: 'أرض', type: 'أرض' as const, share: 25, value: 48750, zakatValue: 0, place: '', image: '', updated: '', notes: '', currency: 'جنيه' as const }];
    const t = netWorth({ savings, assets, debts, payments }, { usd: 50, gold24: 6000 });
    expect(t.usdVal).toBeCloseTo(110406.5);
    expect(t.goldVal).toBeCloseTo((15 + 7) * 6000);
    expect(t.loans).toBeCloseTo(10000 + 719.22 * 50);
    expect(t.debts).toBe(10000);
    expect(t.total).toBeCloseTo(200 + 110406.5 + 132000 + 48750 + 10000 + 35961 - 10000);
  });
  it('الديون: المتبقي بعد السداد', () => {
    const d: Debt = { id: 'D1', date: '', dir: 'عليا', name: '', amount: 16000, currency: 'جنيه', notes: '' };
    const p = [{ id: 'P1', debtId: 'D1', date: '', amount: 13500, notes: '' }, { id: 'P2', debtId: 'OTHER', date: '', amount: 999, notes: '' }];
    expect(debtRemaining(d, p)).toBe(2500);
    expect(debtTotals([d], p, 50)).toEqual({ mine: 0, owe: 2500 });
  });
  it('لقطة السنة فيها الديون بالسالب', () => {
    const data: Data = { ...emptyData(), savings, debts: [{ id: 'D3', date: '', dir: 'عليا', name: 'دهب', amount: 16000, currency: 'جنيه', notes: '' }] };
    const items = snapshotItems(data, { usd: 50, gold24: 6000 });
    expect(items.find(i => i[0].includes('دين'))![1]).toBe(-16000);
    expect(items.map(i => i[0])).toContain('دهب');
  });
});

describe('الجمعية', () => {
  const j: Jamiya = { id: 'J1', name: 'جمعية الشغل', monthly: 500, months: 10, start: '2026-10', turn: 4, fixedName: '', received: false, notes: '' };
  it('قبل الدور', () => {
    const s = jamiyaStatus(j, [], '2026-12');
    expect(s).toMatchObject({ payout: 5000, elapsed: 3, paidCount: 3, turnMonth: '2027-01', monthsToTurn: 1, state: 'upcoming', end: '2027-07' });
  });
  it('جه الدور ولسه مقبضش', () => { expect(jamiyaStatus(j, [], '2027-01').state).toBe('due'); });
  it('قبض', () => { expect(jamiyaStatus({ ...j, received: true }, [], '2027-03').state).toBe('received'); });
  it('لو مربوطة ببند ثوابت بيعد الشهور اللي اتدفعت فعلاً', () => {
    const list = [tx({ cat: 'ثابت', desc: 'الجمعية', date: '2026-10-02' }), tx({ cat: 'ثابت', desc: 'الجمعية', date: '2026-12-01' })];
    expect(jamiyaStatus({ ...j, fixedName: 'الجمعية' }, list, '2026-12').paidCount).toBe(2);
  });
});

describe('autocomplete', () => {
  it('بيرتّب اللي بيبدأ بالكلمة الأول وبيفهم الهمزات والتاء المربوطة', () => {
    const idx = makeIndex([
      { desc: 'سوبر ماركت', date: '2026-12-01', amount: 1200 },
      { desc: 'فاتورة الكهرباء', date: '2026-12-02', amount: 2000 },
      { desc: 'إيجار', date: '2026-12-03', amount: 5000 }
    ]);
    expect(rank(idx, 'فاتوره')[0].label).toBe('فاتورة الكهرباء');
    expect(rank(idx, 'ايجار')[0].label).toBe('إيجار');
    expect(rank(idx, 'كهرب').map(x => x.label)).toEqual(['فاتورة الكهرباء']);
  });
});
