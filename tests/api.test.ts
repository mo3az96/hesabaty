import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeGoogle, sampleSheets } from './fakeGoogle';

vi.mock('../src/lib/auth', () => ({ getToken: async () => 'test-token', invalidate: () => {} }));
const api = await import('../src/lib/api');
const { SH, ZAKAT_RANGES, parseData, mapZakat, txRow } = await import('../src/lib/sheets');

let fake: FakeGoogle;
beforeEach(() => {
  fake = new FakeGoogle({ sheets: sampleSheets() });
  vi.stubGlobal('fetch', fake.fetch);
  api.resetMeta();
});

describe('القراية', () => {
  it('بيقرا كل التابات ويحوّلها لبيانات صحيحة', async () => {
    const raw = await api.readSheets(Object.values(SH));
    const [v, log] = await api.readRanges(ZAKAT_RANGES);
    const d = parseData(raw, mapZakat(v, log));
    expect(d.tx).toHaveLength(1);
    expect(d.tx[0]).toMatchObject({ id: 'T1', type: 'دخل', cat: 'ثابت', amount: 27000 });
    expect(d.fixed.find(f => f.name === 'المرتب')!.kind).toBe('دخل');
    expect(d.assets[0].share).toBe(25);
    expect(d.debts[0]).toMatchObject({ dir: 'ليا', amount: 10000 });
    expect(d.settings).toMatchObject({ usd: 54, gold24: 6000, houseWeekly: 3000 });
    expect(d.zakat.log[0]).toMatchObject({ year: '1447', amount: 17500 });
  });
  it('بيكمّل الخانات الفاضية في آخر الصف بـ ""', async () => {
    const raw = await api.readSheets([SH.sav]);
    expect(raw[SH.sav].rows[0]).toHaveLength(12);
    expect(raw[SH.sav].rows[0][11]).toBe('');
  });
});

describe('الكتابة', () => {
  it('appendRows بيضيف بعد آخر صف والتاريخ والأرقام بيتكتبوا صح', async () => {
    const row = txRow({ id: 'T2', date: '2026-12-15', type: 'مصروف', cat: 'عادي', desc: 'بنزين', amount: 600, person: '', notes: '' });
    const start = await api.appendRows(SH.tx, [row]);
    expect(start).toBe(3);
    expect(fake.sheets[SH.tx][2].slice(0, 6)).toEqual(['T2', '2026-12-15', 'مصروف', 'عادي', 'بنزين', 600]);
  });
  it('النص اللي بيبدأ بـ = مبيتكتبش كمعادلة', async () => {
    const row = txRow({ id: 'T3', date: '2026-12-15', type: 'مصروف', cat: 'عادي', desc: '=SUM(1)', amount: 1, person: '', notes: '' });
    await api.appendRows(SH.tx, [row]);
    expect(fake.sheets[SH.tx][2][4]).toBe('=SUM(1)');
  });
  it('updateRow بيعدّل الصف الصح بالـ ID', async () => {
    await api.updateRow(SH.tx, 'T1', ['T1', '2026-12-01', 'دخل', 'ثابت', 'المرتب', 28000, '', '']);
    expect(fake.sheets[SH.tx][1][5]).toBe(28000);
  });
  it('updateRow و deleteRow بيرموا خطأ لو الـ ID مش موجود', async () => {
    await expect(api.updateRow(SH.tx, 'NOPE', [])).rejects.toThrow('مش موجود');
    await expect(api.deleteRow(SH.tx, 'NOPE')).rejects.toThrow('مش موجود');
  });
  it('deleteRow بيمسح الصف', async () => {
    await api.deleteRow(SH.sav, 'S2');
    expect(fake.sheets[SH.sav].map(r => r[0])).toEqual(['ID', 'S1', 'S3']);
  });
  it('replaceRows بيبدّل الجدول كله ويسيب الهيدر', async () => {
    await api.replaceRows(SH.fixed, [['العيش', 150, 'home', 'نعم', '', 'مصروف']], 6);
    expect(fake.sheets[SH.fixed][0][0]).toBe('البند');
    expect(fake.sheets[SH.fixed][1][0]).toBe('العيش');
    expect(fake.sheets[SH.fixed].slice(2).every(r => r.every(c => c === ''))).toBe(true);
  });
  it('replaceWhere بيمسح صفوف السنة ويضيف الجديدة', async () => {
    await api.appendRows(SH.snaps, [["'2026", 'كاش', 100, '']]);
    await api.replaceWhere(SH.snaps, 1, '2026', [["'2026", 'كاش', 200, ''], ["'2026", 'دولار', 300, '']]);
    const y2026 = fake.sheets[SH.snaps].filter(r => String(r[0]) === '2026');
    expect(y2026.map(r => r[2])).toEqual([200, 300]);
    expect(fake.sheets[SH.snaps].filter(r => String(r[0]) === '2024')).toHaveLength(1);
  });
  it('setRange بيكتب في الخانة', async () => {
    await api.setRange("'الإعدادات'!B3", [[6674]]);
    expect(fake.sheets['الإعدادات'][2][1]).toBe(6674);
  });
});

describe('Drive', () => {
  it('أول صورة بتعمل فولدر للأبلكيشن وبتحفظ رقمه في الإعدادات', async () => {
    const link = await api.uploadImage({ data: btoa('abc'), mime: 'image/jpeg' }, 'test');
    expect(link).toMatch(/drive\.google\.com\/file\/d\/file\d+/);
    const folderId = String(fake.sheets['الإعدادات'][6][1]);
    expect(fake.drive[folderId].name).toBe('Hesabaty Photos');
    await api.uploadImage({ data: btoa('def') }, 'test2'); // التانية بتستخدم نفس الفولدر
    expect(Object.values(fake.drive).filter(f => f.name === 'Hesabaty Photos')).toHaveLength(1);
  });
  it('النسخة الاحتياطية بتنسخ القيم وبتسيب آخر 8 بس', async () => {
    let first = '';
    for (let i = 0; i < 10; i++) { const id = await api.createBackup([SH.tx, SH.fixed], 'Backup ' + i); if (!i) first = id; }
    const sid = Object.keys(fake.created).pop()!;
    expect(fake.created[sid][SH.tx][1][4]).toBe('المرتب');
    const folder = String(fake.sheets['الإعدادات'][10][1]);
    const live = Object.values(fake.drive).filter(f => f.parents.includes(folder) && !f.trashed);
    expect(live).toHaveLength(api.KEEP_BACKUPS);
    expect(fake.drive[first].trashed).toBe(true);
  });
});
