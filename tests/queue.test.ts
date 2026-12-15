import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeGoogle, sampleSheets } from './fakeGoogle';

vi.mock('../src/lib/auth', () => ({ getToken: async () => 'test-token', invalidate: () => {} }));
const store: Record<string, string> = {};
vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
let online = true;
vi.stubGlobal('navigator', { get onLine() { return online; } });

const { API, resetMeta } = await import('../src/lib/api');
const { write, flush, queueSize, clearQueue } = await import('../src/lib/queue');

let fake: FakeGoogle;
beforeEach(() => {
  fake = new FakeGoogle({ sheets: sampleSheets() });
  vi.stubGlobal('fetch', fake.fetch);
  resetMeta(); clearQueue(); online = true;
});
const row = (id: string, amount: number) => [id, '2026-12-15', 'مصروف', 'عادي', 'test', amount, '', ''];

describe('طابور الكتابة من غير نت', () => {
  it('مع النت بيكتب على طول', async () => {
    expect(await write(API, 'appendRows', 'الحركات', [row('T2', 10)])).toEqual({ queued: false });
    expect(fake.sheets['الحركات']).toHaveLength(3);
  });
  it('من غير نت بيحفظ في الطابور، ولما النت يرجع بيرفع بالترتيب', async () => {
    online = false; fake.offline = true;
    expect(await write(API, 'appendRows', 'الحركات', [row('T2', 10)])).toEqual({ queued: true });
    await write(API, 'updateRow', 'الحركات', 'T2', row('T2', 20));
    await write(API, 'appendRows', 'الحركات', [row('T3', 30)]);
    expect(queueSize()).toBe(3);
    expect(fake.sheets['الحركات']).toHaveLength(2);
    online = true; fake.offline = false;
    expect(await flush(API)).toEqual({ done: 3, failed: [] });
    expect(queueSize()).toBe(0);
    expect(fake.sheets['الحركات'].slice(2).map(r => [r[0], r[5]])).toEqual([['T2', 20], ['T3', 30]]);
  });
  it('لو النت فصل في النص (TypeError) بيحفظ في الطابور', async () => {
    fake.offline = true; // navigator بيقول online بس الطلب فشل
    expect(await write(API, 'appendRows', 'الحركات', [row('T2', 10)])).toEqual({ queued: true });
  });
  it('لو فيه حاجات في الطابور، الكتابة الجديدة بتستنى وراها عشان الترتيب', async () => {
    online = false; fake.offline = true;
    await write(API, 'appendRows', 'الحركات', [row('T2', 10)]);
    online = true; fake.offline = false;
    expect(await write(API, 'deleteRow', 'الحركات', 'T2')).toEqual({ queued: true });
    await flush(API);
    expect(fake.sheets['الحركات'].map(r => r[0])).toEqual(['ID', 'T1']);
  });
  it('عملية فاشلة لسبب تاني بتتشال ومتوقفش الطابور', async () => {
    online = false; fake.offline = true;
    await write(API, 'deleteRow', 'الحركات', 'NOPE');
    await write(API, 'appendRows', 'الحركات', [row('T4', 40)]);
    online = true; fake.offline = false;
    const r = await flush(API);
    expect(r.done).toBe(1);
    expect(r.failed[0]).toMatch('مش موجود');
    expect(fake.sheets['الحركات'].map(r => r[0])).toEqual(['ID', 'T1', 'T4']);
  });
  it('لو النت لسه فاصل، flush بيسيب الطابور زي ما هو', async () => {
    online = false; fake.offline = true;
    await write(API, 'appendRows', 'الحركات', [row('T2', 10)]);
    expect(await flush(API)).toEqual({ done: 0, failed: [] });
    expect(queueSize()).toBe(1);
  });
});
