// نسخة مزيفة من Google Sheets API و Drive API للتست.
// بتشتغل في الذاكرة وبتفهم نفس الـ requests اللي src/lib/api.ts بيبعتها.
type Cell = string | number | boolean;
type Grid = Cell[][];

export interface FakeOpts { sheets: Record<string, Grid>; offline?: boolean }

const colIdx = (L: string) => { let n = 0; for (const ch of L) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
function parseRange(rng: string) {
  const m = rng.match(/^'((?:[^']|'')+)'!([A-Z]*)(\d*)(?::([A-Z]*)(\d*))?$/);
  if (!m) throw new Error('bad range ' + rng);
  return { name: m[1].replace(/''/g, "'"), c1: colIdx(m[2] || 'A'), r1: Number(m[3] || 1), c2: m[4] ? colIdx(m[4]) : null, r2: m[5] ? Number(m[5]) : null };
}
/** بيقلّد USER_ENTERED: '' في الأول = نص، الأرقام بتبقى أرقام */
const userEntered = (v: Cell): Cell => {
  if (typeof v !== 'string') return v;
  if (v.startsWith("'")) return v.slice(1);
  if (v !== '' && /^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
};

export class FakeGoogle {
  sheets: Record<string, Grid>;
  ids: Record<string, number> = {};
  drive: Record<string, { name: string; parents: string[]; trashed: boolean; mime: string; created: number; owned: boolean }> = {};
  created: Record<string, Record<string, Grid>> = {};
  offline = false;
  calls: string[] = [];
  private seq = 0;

  constructor(o: FakeOpts) {
    this.sheets = JSON.parse(JSON.stringify(o.sheets));
    Object.keys(this.sheets).forEach((k, i) => { this.ids[k] = i; });
    this.offline = !!o.offline;
  }

  private get(rng: string, sheets = this.sheets): Cell[][] {
    const { name, c1, r1, c2, r2 } = parseRange(rng);
    const g = sheets[name] || [];
    const out: Cell[][] = [];
    for (let i = r1 - 1; i < (r2 == null ? g.length : Math.min(r2, g.length)); i++) {
      const row = g[i] || [];
      out.push(row.slice(c1 - 1, c2 == null ? row.length : Math.min(c2, row.length)));
    }
    for (const r of out) while (r.length && r[r.length - 1] === '') r.pop();
    while (out.length && !out[out.length - 1].length) out.pop();
    return out;
  }
  private put(rng: string, values: Cell[][], sheets = this.sheets, raw = false) {
    const { name, c1, r1 } = parseRange(rng);
    const g = (sheets[name] = sheets[name] || []);
    values.forEach((row, i) => {
      const ri = r1 - 1 + i;
      while (g.length <= ri) g.push([]);
      while (g[ri].length < c1 - 1 + row.length) g[ri].push('');
      row.forEach((v, j) => { g[ri][c1 - 1 + j] = raw ? v : userEntered(v); });
    });
  }

  fetch = async (input: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<Response> => {
    if (this.offline) throw new TypeError('Failed to fetch');
    const url = new URL(input), path = decodeURIComponent(url.pathname), method = init.method || 'GET';
    this.calls.push(method + ' ' + path.replace(/^.*\/spreadsheets\/[^/:]+/, '').replace('/drive/v3', ''));
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });

    // ---- Drive ----
    if (url.hostname === 'www.googleapis.com') {
      if (path.startsWith('/upload/')) { const id = 'file' + ++this.seq; this.drive[id] = { name: 'upload', parents: [], trashed: false, mime: 'image/jpeg', created: Date.now(), owned: true }; return json({ id }); }
      const m = path.match(/\/files\/?([^/]*)$/), id = m && m[1];
      if (!id && method === 'POST') { const nid = 'folder' + ++this.seq; this.drive[nid] = { name: body.name, parents: ['root'], trashed: false, mime: body.mimeType, created: Date.now(), owned: true }; return json({ id: nid }); }
      if (!id && method === 'GET') {
        const parent = (url.searchParams.get('q') || '').match(/'([^']+)' in parents/)?.[1];
        const files = Object.entries(this.drive).filter(([, f]) => f.parents.includes(parent!) && !f.trashed).sort((a, b) => b[1].created - a[1].created).map(([id]) => ({ id }));
        return json({ files });
      }
      const f = id ? this.drive[id] : undefined;
      if (!f || !f.owned) return new Response(JSON.stringify({ error: { message: 'File not found' } }), { status: 404, headers: { 'content-type': 'application/json' } });
      if (method === 'PATCH') {
        if (body && body.trashed) f.trashed = true;
        const add = url.searchParams.get('addParents'), rem = url.searchParams.get('removeParents');
        if (rem) f.parents = f.parents.filter(p => p !== rem);
        if (add) f.parents.push(add);
        return json({ id });
      }
      return json({ id, trashed: f.trashed, capabilities: { canAddChildren: f.mime.includes('folder') } });
    }

    // ---- Sheets ----
    if (path === '/v4/spreadsheets' && method === 'POST') {
      const nid = 'ss' + ++this.seq;
      this.created[nid] = {};
      for (const s of body.sheets) this.created[nid][s.properties.title] = [];
      this.drive[nid] = { name: body.properties.title, parents: ['root'], trashed: false, mime: 'sheet', created: Date.now() + this.seq, owned: true };
      return json({ spreadsheetId: nid });
    }
    const target = path.match(/^\/v4\/spreadsheets\/([^/:]+)/)![1];
    const book = this.created[target] || this.sheets;
    if (path.endsWith('values:batchGet')) return json({ valueRanges: url.searchParams.getAll('ranges').map(r => ({ range: r, values: this.get(r, book) })) });
    if (path.endsWith('values:batchUpdate')) { for (const d of body.data) this.put(d.range, d.values, book, body.valueInputOption === 'RAW'); return json({}); }
    if (path.endsWith(':clear')) {
      const { name, c1, r1, c2, r2 } = parseRange(path.split('/values/')[1].replace(/:clear$/, ''));
      const g = book[name];
      for (let i = r1 - 1; i < Math.min(r2!, g.length); i++) for (let j = c1 - 1; j < Math.min(c2!, g[i].length); j++) g[i][j] = '';
      return json({});
    }
    if (path.includes('/values/') && method === 'PUT') { this.put(path.split('/values/')[1], body.values, book); return json({}); }
    if (path.endsWith(':batchUpdate')) {
      for (const rq of body.requests) {
        if (rq.deleteDimension) {
          const r = rq.deleteDimension.range, name = Object.keys(this.ids).find(k => this.ids[k] === r.sheetId)!;
          this.sheets[name].splice(r.startIndex, r.endIndex - r.startIndex);
        }
      }
      return json({ replies: [] });
    }
    if (method === 'GET') return json({ sheets: Object.keys(this.sheets).map(k => ({ properties: { sheetId: this.ids[k], title: k, gridProperties: { rowCount: 1000, columnCount: 26 } } })) });
    throw new Error('unhandled ' + method + ' ' + path);
  };
}

/** بيانات تجريبية شبه الشيت الحقيقي */
export const sampleSheets = (): Record<string, Grid> => ({
  'الحركات': [['ID', 'التاريخ', 'النوع', 'التصنيف', 'البيان', 'المبلغ', 'لصالح', 'ملاحظات', 'وقت', 'الشهر'], ['T1', '2026-12-01', 'دخل', 'ثابت', 'المرتب', 27000, '', '', '', '2026-12']],
  'الثوابت': [['البند', 'المبلغ', 'لصالح', 'مفعّل', 'ملاحظات', 'النوع'], ['سلمى', 1000, 'Salma', 'نعم', '', 'مصروف'], ['مصاريف البيت', 3000, 'home', 'نعم', '', 'مصروف'], ['المرتب', 27000, '', 'نعم', '', 'دخل']],
  'الأشخاص': [['الاسم'], ['Salma'], ['home']],
  'المدخرات': [['ID'], ['S1', '2026-12-15', 'دولار', 'إضافة', 2208.13, '', 'الحساب', '', '', '', '', ''], ['S2', '2025-08-19', 'دهب', 'إضافة', 5, 24, '', 'سبيكة', '', '', 115000, 'G1'], ['S3', '2025-08-19', 'دهب', 'إضافة', 8, 21, '', 'جنيه', '', '', '', 'G1']],
  'الأصول': [['ID'], ['A1', 'ربع الأرض', 'أرض', 0.25, 48750, 48750, '', '', '2026-12-15', '', 'جنيه']],
  'البيت': [['ID']],
  'المساهمين': [['الاسم'], ['أنا', 3000, 'نعم', ''], ['oldman 1', 5500, 'لا', '']],
  'أسابيع البيت': [['تاريخ'], ['2026-12-01', '']],
  'لقطات سنوية': [['السنة'], ['2024', 'كاش', 35000, '']],
  'الديون والسلف': [['ID', 'التاريخ', 'الاتجاه', 'الاسم', 'المبلغ', 'العملة', 'ملاحظات', 'المتبقي'], ['D1', '2025-12-17', 'ليا', 'مصطفى', 10000, 'جنيه', '', 10000]],
  'السداد': [['ID']],
  'الجمعيات': [['ID']],
  'الإعدادات': [['k', 'v'], ['usd', 54], ['g24', 6000], ['g21', 5250], ['n', 85], ['r', 0.025], ['folder', ''], ['upd', '2026-12-15'], ['w', 3000], ['usdfb', 54], ['bk', ''], ['lastbk', '']],
  'الزكاة': [['حساب'], ['البند'], ['كاش', 200], ['دولار', 2208], ['x', 119000], ['g', 22], ['gv', 132000], ['a', 58750], ['d', 0], ['b', 310000], ['n', 510000], ['s', 'أقل من النصاب'], ['z', 0], ['m'], [''], ['سجل'], ['h'], ['1447', '2026-03-04', 700750, 17500, '']]
});
