// طبقة البيانات: نفس الدوال اللي كانت في Code.gs، بس بتكلّم Google Sheets API و Drive API من المتصفح مباشرة.
import { SPREADSHEET_ID } from './config.js';
import { getToken, invalidate } from './auth.js';

const SHEETS = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}`;
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const SETTINGS_FOLDER_CELL = "'الإعدادات'!B7";
const PHOTOS_FOLDER_NAME = 'Hesabaty Photos';

/* ============ HTTP ============ */
async function g(url, opts = {}, retry = true) {
  const token = await getToken();
  const headers = { Authorization: 'Bearer ' + token, ...(opts.headers || {}) };
  if (opts.json !== undefined) { headers['Content-Type'] = 'application/json'; opts = { ...opts, body: JSON.stringify(opts.json) }; }
  const r = await fetch(url, { ...opts, headers });
  if (r.status === 401 && retry) { invalidate(); return g(url, opts, false); }
  if (!r.ok) {
    let msg = r.status + ' ' + r.statusText;
    try { const j = await r.json(); msg = (j.error && j.error.message) || msg; } catch (e) { /* ignore */ }
    const err = new Error(msg); err.status = r.status; throw err;
  }
  if (r.status === 204) return null;
  const ct = r.headers.get('content-type') || '';
  return ct.includes('json') ? r.json() : r.blob();
}

/* ============ Helpers ============ */
const q = name => `'${String(name).replace(/'/g, "''")}'`;
const colLetter = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const normRows = rows => { const w = Math.max(0, ...rows.map(r => r.length)); return rows.map(r => { const x = []; for (let i = 0; i < w; i++) x.push(r[i] === undefined || r[i] === null ? '' : r[i]); return x; }); };

let meta = null;
async function sheetMeta(name, force) {
  if (!meta || force || !meta[name]) {
    const j = await g(`${SHEETS}?fields=sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))`);
    meta = {};
    j.sheets.forEach(s => { meta[s.properties.title] = s.properties; });
  }
  if (!meta[name]) throw new Error('التاب "' + name + '" مش موجود');
  return meta[name];
}

async function batchGet(ranges) {
  const p = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'FORMATTED_STRING' });
  ranges.forEach(r => p.append('ranges', r));
  const j = await g(`${SHEETS}/values:batchGet?${p}`);
  return (j.valueRanges || []).map(v => v.values || []);
}

async function batchUpdate(requests) {
  return g(`${SHEETS}:batchUpdate`, { method: 'POST', json: { requests } });
}

async function writeValues(range, values) {
  const p = new URLSearchParams({ valueInputOption: 'USER_ENTERED' });
  return g(`${SHEETS}/values/${encodeURIComponent(range)}?${p}`, { method: 'PUT', json: { range, majorDimension: 'ROWS', values } });
}

async function colValues(name, col = 1) {
  const L = colLetter(col);
  const [v] = await batchGet([`${q(name)}!${L}:${L}`]);
  return v.map(r => (r[0] === undefined ? '' : r[0]));
}

async function findRow(name, id) {
  const ids = await colValues(name, 1);
  for (let i = 1; i < ids.length; i++) if (String(ids[i]) === String(id)) return i + 1;
  return -1;
}

async function ensureGrid(name, lastRow, width) {
  const m = await sheetMeta(name);
  const reqs = [];
  if (lastRow > m.gridProperties.rowCount) reqs.push({ appendDimension: { sheetId: m.sheetId, dimension: 'ROWS', length: lastRow - m.gridProperties.rowCount + 200 } });
  if (width > m.gridProperties.columnCount) reqs.push({ appendDimension: { sheetId: m.sheetId, dimension: 'COLUMNS', length: width - m.gridProperties.columnCount } });
  if (reqs.length) { await batchUpdate(reqs); await sheetMeta(name, true); }
}

/* ============ القراية ============ */
async function readSheets(names) {
  const vals = await batchGet(names.map(n => `${q(n)}!A1:Z`));
  const res = {};
  names.forEach((n, i) => {
    const v = vals[i] || [];
    res[n] = { header: v[0] || [], rows: normRows(v.slice(1)) };
  });
  return res;
}

async function readRanges(refs) {
  return (await batchGet(refs)).map(normRows);
}

/* ============ الكتابة ============ */
async function appendRows(name, rows) {
  if (!rows || !rows.length) return 0;
  const ids = await colValues(name, 1);
  let last = ids.length;
  while (last > 0 && ids[last - 1] === '') last--;
  const start = last + 1;
  const width = Math.max(...rows.map(r => r.length));
  await ensureGrid(name, start + rows.length - 1, width);
  await writeValues(`${q(name)}!A${start}`, rows.map(r => { const x = r.slice(); while (x.length < width) x.push(''); return x; }));
  return start;
}

async function updateRow(name, id, row) {
  const r = await findRow(name, id);
  if (r < 0) throw new Error('العنصر مش موجود');
  await writeValues(`${q(name)}!A${r}`, [row]);
  return r;
}

async function deleteRow(name, id) {
  const r = await findRow(name, id);
  if (r < 0) throw new Error('العنصر مش موجود');
  const m = await sheetMeta(name);
  await batchUpdate([{ deleteDimension: { range: { sheetId: m.sheetId, dimension: 'ROWS', startIndex: r - 1, endIndex: r } } }]);
  return id;
}

async function replaceRows(name, rows, cols) {
  const ids = await colValues(name, 1);
  if (ids.length >= 2) {
    const range = `${q(name)}!A2:${colLetter(cols)}${ids.length}`;
    await g(`${SHEETS}/values/${encodeURIComponent(range)}:clear`, { method: 'POST', json: {} });
  }
  if (rows && rows.length) {
    await ensureGrid(name, rows.length + 1, cols);
    await writeValues(`${q(name)}!A2`, rows.map(r => { const x = r.slice(0, cols); while (x.length < cols) x.push(''); return x; }));
  }
  return rows ? rows.length : 0;
}

async function replaceWhere(name, col, value, rows) {
  const vals = await colValues(name, col);
  const m = await sheetMeta(name);
  const hits = [];
  for (let i = 1; i < vals.length; i++) if (String(vals[i]) === String(value)) hits.push(i);
  if (hits.length) {
    await batchUpdate(hits.reverse().map(i => ({ deleteDimension: { range: { sheetId: m.sheetId, dimension: 'ROWS', startIndex: i, endIndex: i + 1 } } })));
  }
  return appendRows(name, rows || []);
}

async function setRange(ref, values) {
  await writeValues(ref, values);
  return true;
}

/* ============ الصور (Drive) ============ */
async function photosFolder() {
  const [[row = []]] = await batchGet([SETTINGS_FOLDER_CELL]);
  const id = String(row[0] || '').trim();
  if (id) {
    try {
      const f = await g(`${DRIVE}/${id}?fields=id,trashed,capabilities/canAddChildren`);
      if (!f.trashed && f.capabilities && f.capabilities.canAddChildren) return id;
    } catch (e) { /* مش متاح للأبلكيشن، هنعمل فولدر جديد */ }
  }
  const f = await g(`${DRIVE}?fields=id`, { method: 'POST', json: { name: PHOTOS_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' } });
  await writeValues(SETTINGS_FOLDER_CELL, [["'" + f.id]]);
  return f.id;
}

async function uploadImage(img, label) {
  if (!img || !img.data) return '';
  const folder = await photosFolder();
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  const name = `${label || 'photo'} ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}${pad(d.getMinutes())}.jpg`;
  const bin = atob(img.data), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const boundary = 'hesabaty' + Date.now();
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify({ name, parents: [folder] }),
    `\r\n--${boundary}\r\nContent-Type: ${img.mime || 'image/jpeg'}\r\n\r\n`,
    bytes,
    `\r\n--${boundary}--`
  ]);
  const f = await g(`${UPLOAD}?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body });
  return `https://drive.google.com/file/d/${f.id}/view`;
}

async function getImage(link) {
  const m = String(link || '').match(/[-\w]{25,}/);
  if (!m) return '';
  const blob = await g(`${DRIVE}/${m[0]}?alt=media`);
  return URL.createObjectURL(blob);
}

export const API = { readSheets, readRanges, appendRows, updateRow, deleteRow, replaceRows, replaceWhere, setRange, uploadImage, getImage };
