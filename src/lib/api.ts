// طبقة البيانات: بتكلّم Google Sheets API و Drive API من المتصفح مباشرة.
import { SPREADSHEET_ID } from './config';
import { getToken, invalidate } from './auth';
import type { Row } from './types';

const SHEETS_ROOT = 'https://sheets.googleapis.com/v4/spreadsheets';
const SHEETS = `${SHEETS_ROOT}/${SPREADSHEET_ID}`;
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const SETTINGS_FOLDER_CELL = "'الإعدادات'!B7";
const PHOTOS_FOLDER_NAME = 'Hesabaty Photos';

export class ApiError extends Error { status: number; constructor(m: string, s: number) { super(m); this.status = s; } }

/* ============ HTTP ============ */
interface ReqOpts { method?: string; json?: unknown; headers?: Record<string, string>; body?: BodyInit }
async function g<T = any>(url: string, opts: ReqOpts = {}, retry = true): Promise<T> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const token = await getToken();
  const headers: Record<string, string> = { Authorization: 'Bearer ' + token, ...(opts.headers || {}) };
  let body = opts.body;
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.json); }
  const r = await fetch(url, { method: opts.method || 'GET', headers, body });
  if (r.status === 401 && retry) { invalidate(); return g<T>(url, opts, false); }
  if (!r.ok) {
    let msg = r.status + ' ' + r.statusText;
    try { const j = await r.json(); msg = (j.error && j.error.message) || msg; } catch { /* ignore */ }
    throw new ApiError(msg, r.status);
  }
  if (r.status === 204) return null as T;
  const ct = r.headers.get('content-type') || '';
  return (ct.includes('json') ? r.json() : r.blob()) as Promise<T>;
}

/* ============ Helpers ============ */
export const q = (name: string) => `'${String(name).replace(/'/g, "''")}'`;
export const colLetter = (n: number) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const normRows = (rows: Row[]): Row[] => { const w = Math.max(0, ...rows.map(r => r.length)); return rows.map(r => { const x: Row = []; for (let i = 0; i < w; i++) x.push(r[i] === undefined || r[i] === null ? '' : r[i]); return x; }); };
const padRows = (rows: Row[], w: number) => rows.map(r => { const x = r.slice(0, w); while (x.length < w) x.push(''); return x; });

interface SheetProps { sheetId: number; title: string; gridProperties: { rowCount: number; columnCount: number } }
let meta: Record<string, SheetProps> | null = null;
export const resetMeta = () => { meta = null; };
async function sheetMeta(name: string, force = false): Promise<SheetProps> {
  if (!meta || force || !meta[name]) {
    const j = await g<{ sheets: { properties: SheetProps }[] }>(`${SHEETS}?fields=sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`);
    meta = {};
    for (const s of j.sheets) meta[s.properties.title] = s.properties;
  }
  if (!meta[name]) throw new Error('التاب "' + name + '" مش موجود');
  return meta[name];
}

async function batchGet(ranges: string[], spreadsheet = SHEETS): Promise<Row[][]> {
  const p = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'FORMATTED_STRING' });
  ranges.forEach(r => p.append('ranges', r));
  const j = await g<{ valueRanges?: { values?: Row[] }[] }>(`${spreadsheet}/values:batchGet?${p}`);
  return (j.valueRanges || []).map(v => v.values || []);
}
const batchUpdate = (requests: unknown[]) => g(`${SHEETS}:batchUpdate`, { method: 'POST', json: { requests } });
function writeValues(range: string, values: Row[], spreadsheet = SHEETS) {
  const p = new URLSearchParams({ valueInputOption: 'USER_ENTERED' });
  return g(`${spreadsheet}/values/${encodeURIComponent(range)}?${p}`, { method: 'PUT', json: { range, majorDimension: 'ROWS', values } });
}
async function colValues(name: string, col = 1) {
  const L = colLetter(col);
  const [v] = await batchGet([`${q(name)}!${L}:${L}`]);
  return v.map(r => (r[0] === undefined ? '' : r[0]));
}
async function findRow(name: string, id: string) {
  const ids = await colValues(name, 1);
  for (let i = 1; i < ids.length; i++) if (String(ids[i]) === String(id)) return i + 1;
  return -1;
}
async function ensureGrid(name: string, lastRow: number, width: number) {
  const m = await sheetMeta(name);
  const reqs: unknown[] = [];
  if (lastRow > m.gridProperties.rowCount) reqs.push({ appendDimension: { sheetId: m.sheetId, dimension: 'ROWS', length: lastRow - m.gridProperties.rowCount + 200 } });
  if (width > m.gridProperties.columnCount) reqs.push({ appendDimension: { sheetId: m.sheetId, dimension: 'COLUMNS', length: width - m.gridProperties.columnCount } });
  if (reqs.length) { await batchUpdate(reqs); await sheetMeta(name, true); }
}

/* ============ القراية ============ */
export async function readSheets(names: string[]) {
  const vals = await batchGet(names.map(n => `${q(n)}!A1:Z`));
  const res: Record<string, { header: Row; rows: Row[] }> = {};
  names.forEach((n, i) => { const v = vals[i] || []; res[n] = { header: v[0] || [], rows: normRows(v.slice(1)) }; });
  return res;
}
export async function readRanges(refs: string[]) { return (await batchGet(refs)).map(normRows); }

/* ============ الكتابة ============ */
export async function appendRows(name: string, rows: Row[]) {
  if (!rows || !rows.length) return 0;
  const ids = await colValues(name, 1);
  let last = ids.length;
  while (last > 0 && ids[last - 1] === '') last--;
  const start = last + 1, width = Math.max(...rows.map(r => r.length));
  await ensureGrid(name, start + rows.length - 1, width);
  await writeValues(`${q(name)}!A${start}`, padRows(rows, width));
  return start;
}
export async function updateRow(name: string, id: string, row: Row) {
  const r = await findRow(name, id);
  if (r < 0) throw new ApiError('العنصر مش موجود', 404);
  await writeValues(`${q(name)}!A${r}`, [row]);
  return r;
}
export async function deleteRow(name: string, id: string) {
  const r = await findRow(name, id);
  if (r < 0) throw new ApiError('العنصر مش موجود', 404);
  const m = await sheetMeta(name);
  await batchUpdate([{ deleteDimension: { range: { sheetId: m.sheetId, dimension: 'ROWS', startIndex: r - 1, endIndex: r } } }]);
  return id;
}
export async function replaceRows(name: string, rows: Row[], cols: number) {
  const ids = await colValues(name, 1);
  if (ids.length >= 2) {
    const range = `${q(name)}!A2:${colLetter(cols)}${ids.length}`;
    await g(`${SHEETS}/values/${encodeURIComponent(range)}:clear`, { method: 'POST', json: {} });
  }
  if (rows.length) { await ensureGrid(name, rows.length + 1, cols); await writeValues(`${q(name)}!A2`, padRows(rows, cols)); }
  return rows.length;
}
export async function replaceWhere(name: string, col: number, value: string, rows: Row[]) {
  const vals = await colValues(name, col), m = await sheetMeta(name), hits: number[] = [];
  for (let i = 1; i < vals.length; i++) if (String(vals[i]) === String(value)) hits.push(i);
  if (hits.length) await batchUpdate(hits.reverse().map(i => ({ deleteDimension: { range: { sheetId: m.sheetId, dimension: 'ROWS', startIndex: i, endIndex: i + 1 } } })));
  return appendRows(name, rows);
}
export async function setRange(ref: string, values: Row[]) { await writeValues(ref, values); return true; }

/* ============ Drive ============ */
async function ensureAppFolder(cell: string, name: string) {
  const [[row = []]] = await batchGet([cell]);
  const id = String(row[0] || '').trim();
  if (id) {
    try {
      const f = await g<{ trashed: boolean; capabilities?: { canAddChildren: boolean } }>(`${DRIVE}/${id}?fields=id,trashed,capabilities/canAddChildren`);
      if (!f.trashed && f.capabilities?.canAddChildren) return id;
    } catch { /* مش متاح للأبلكيشن، هنعمل فولدر جديد */ }
  }
  const f = await g<{ id: string }>(`${DRIVE}?fields=id`, { method: 'POST', json: { name, mimeType: 'application/vnd.google-apps.folder' } });
  await writeValues(cell, [["'" + f.id]]);
  return f.id;
}
export async function uploadImage(img: { data: string; mime?: string }, label: string) {
  if (!img || !img.data) return '';
  const folder = await ensureAppFolder(SETTINGS_FOLDER_CELL, PHOTOS_FOLDER_NAME);
  const d = new Date(), p2 = (n: number) => String(n).padStart(2, '0');
  const name = `${label || 'photo'} ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}${p2(d.getMinutes())}.jpg`;
  const bin = atob(img.data), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const boundary = 'hesabaty' + Date.now();
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`, JSON.stringify({ name, parents: [folder] }),
    `\r\n--${boundary}\r\nContent-Type: ${img.mime || 'image/jpeg'}\r\n\r\n`, bytes, `\r\n--${boundary}--`
  ]);
  const f = await g<{ id: string }>(`${UPLOAD}?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body });
  return `https://drive.google.com/file/d/${f.id}/view`;
}
export async function getImage(link: string) {
  const m = String(link || '').match(/[-\w]{25,}/);
  if (!m) return '';
  const blob = await g<Blob>(`${DRIVE}/${m[0]}?alt=media`);
  return URL.createObjectURL(blob);
}

/* ============ النسخ الاحتياطي ============ */
const BACKUP_FOLDER_CELL = "'الإعدادات'!B11";
const BACKUP_FOLDER_NAME = 'Hesabaty Backups';
export const KEEP_BACKUPS = 8;

/** بيعمل شيت جديد فيه نسخة من قيم كل التابات، وبيحطه في فولدر النسخ، وبيمسح الأقدم من آخر 8 نسخ */
export async function createBackup(tabs: string[], title: string) {
  const vals = await (async () => {
    const p = new URLSearchParams({ valueRenderOption: 'FORMATTED_VALUE' });
    tabs.forEach(t => p.append('ranges', `${q(t)}!A1:Z`));
    const j = await g<{ valueRanges?: { values?: Row[] }[] }>(`${SHEETS}/values:batchGet?${p}`);
    return (j.valueRanges || []).map(v => v.values || []);
  })();
  const ss = await g<{ spreadsheetId: string }>(SHEETS_ROOT, {
    method: 'POST',
    json: { properties: { title, locale: 'en_US', timeZone: 'Africa/Cairo' }, sheets: tabs.map(t => ({ properties: { title: t, rightToLeft: true } })) }
  });
  const data = tabs.map((t, i) => ({ range: `${q(t)}!A1`, values: vals[i].length ? vals[i] : [['']] }));
  await g(`${SHEETS_ROOT}/${ss.spreadsheetId}/values:batchUpdate`, { method: 'POST', json: { valueInputOption: 'RAW', data } });
  const folder = await ensureAppFolder(BACKUP_FOLDER_CELL, BACKUP_FOLDER_NAME);
  await g(`${DRIVE}/${ss.spreadsheetId}?addParents=${folder}&removeParents=root&fields=id`, { method: 'PATCH', json: {} });
  const list = await g<{ files: { id: string }[] }>(`${DRIVE}?q=${encodeURIComponent(`'${folder}' in parents and trashed = false`)}&orderBy=createdTime desc&fields=files(id)&pageSize=100`);
  for (const f of (list.files || []).slice(KEEP_BACKUPS)) await g(`${DRIVE}/${f.id}`, { method: 'PATCH', json: { trashed: true } });
  return ss.spreadsheetId;
}

export const API = { readSheets, readRanges, appendRows, updateRow, deleteRow, replaceRows, replaceWhere, setRange, uploadImage, getImage };
export type ApiName = keyof typeof API;
