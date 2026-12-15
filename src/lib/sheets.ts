// ربط تابات الشيت بالأنواع: أسماء التابات، وتحويل الصفوف لـ objects والعكس
import type { Asset, Contributor, Data, Debt, Fixed, HouseEntry, Jamiya, Payment, Row, Saving, Settings, Snapshot, Tx, WeekAnchor, Zakat } from './types';
import { clean, str, toNum } from './format';

export const SH = {
  tx: 'الحركات', fixed: 'الثوابت', people: 'الأشخاص', sav: 'المدخرات', assets: 'الأصول', house: 'البيت',
  contrib: 'المساهمين', weeks: 'أسابيع البيت', snaps: 'لقطات سنوية', debts: 'الديون والسلف', payments: 'السداد',
  jamiyas: 'الجمعيات', settings: 'الإعدادات'
} as const;
export const ZAKAT_SHEET = 'الزكاة';
export const ZAKAT_RANGES = ["'الزكاة'!B3:B13", "'الزكاة'!A18:E400"];
export const SETTINGS_CELLS = {
  gold24: "'الإعدادات'!B3", updated: "'الإعدادات'!B8", houseWeekly: "'الإعدادات'!B9",
  backupFolder: "'الإعدادات'!B11", lastBackup: "'الإعدادات'!B12"
};

const cleanRow = (r: Row): Row => r.map(clean);
const nonEmpty = (r: Row) => r[0] !== '' && r[0] != null;

/* ---------- الحركات ---------- */
export const mapTx = (r: Row): Tx => ({ id: str(r[0]), date: str(r[1]), type: str(r[2]) === 'دخل' ? 'دخل' : 'مصروف', cat: str(r[3]) === 'ثابت' ? 'ثابت' : 'عادي', desc: str(r[4]), amount: toNum(r[5]), person: str(r[6]), notes: str(r[7]) });
export const txRow = (t: Tx): Row => cleanRow([t.id, t.date, t.type, t.cat, t.desc, t.amount, t.person, t.notes]);
/* ---------- الثوابت ---------- */
export const mapFixed = (r: Row): Fixed => ({ name: str(r[0]), amount: toNum(r[1]), person: str(r[2]), active: str(r[3]) !== 'لا', notes: str(r[4]), kind: str(r[5]) === 'دخل' ? 'دخل' : 'مصروف' });
export const fixedRow = (f: Fixed): Row => cleanRow([f.name, f.amount, f.person, f.active ? 'نعم' : 'لا', f.notes, f.kind]);
/* ---------- المدخرات ---------- */
export const mapSav = (r: Row): Saving => ({
  id: str(r[0]), date: str(r[1]), type: (str(r[2]) || 'جنيه') as Saving['type'], action: str(r[3]) === 'سحب' ? 'سحب' : 'إضافة',
  qty: toNum(r[4]), karat: r[5] === '' || r[5] == null ? '' : toNum(r[5]), place: str(r[6]), desc: str(r[7]), image: str(r[8]),
  notes: str(r[9]), cost: toNum(r[10]), group: str(r[11])
});
export const savRow = (s: Saving): Row => cleanRow([s.id, s.date, s.type, s.action, s.qty, s.karat, s.place, s.desc, s.image, s.notes, s.cost || '', s.group || '']);
/* ---------- الأصول ---------- */
export const mapAsset = (r: Row): Asset => ({
  id: str(r[0]), name: str(r[1]), type: str(r[2]) === 'بيزنس' ? 'بيزنس' : 'أرض', share: r[3] === '' ? '' : Math.round(toNum(r[3]) * 10000) / 100,
  value: toNum(r[4]), zakatValue: toNum(r[5]), place: str(r[6]), image: str(r[7]), updated: str(r[8]), notes: str(r[9]), currency: str(r[10]) === 'دولار' ? 'دولار' : 'جنيه'
});
export const assetRow = (a: Asset, today: string): Row => cleanRow([a.id, a.name, a.type, a.share === '' ? '' : a.share / 100, a.value, a.zakatValue, a.place, a.image, today, a.notes, a.currency]);
/* ---------- البيت ---------- */
export const mapHouse = (r: Row): HouseEntry => ({ id: str(r[0]), date: str(r[1]), kind: str(r[2]) === 'مساهمة' ? 'مساهمة' : 'مصروف', desc: str(r[3]), amount: toNum(r[4]), who: str(r[5]), notes: str(r[6]) });
export const houseRow = (h: HouseEntry): Row => cleanRow([h.id, h.date, h.kind, h.desc, h.amount, h.who, h.notes]);
export const mapContrib = (r: Row): Contributor => ({ name: str(r[0]), amount: toNum(r[1]), me: str(r[2]) === 'نعم', notes: str(r[3]) });
export const contribRow = (c: Contributor): Row => cleanRow([c.name, c.amount, c.me ? 'نعم' : 'لا', c.notes]);
export const mapWeek = (r: Row): WeekAnchor => ({ start: str(r[0]), notes: str(r[1]) });
/* ---------- اللقطات ---------- */
export const mapSnap = (r: Row): Snapshot => ({ year: str(r[0]), item: str(r[1]), value: toNum(r[2]), notes: str(r[3]) });
export const snapRow = (s: Snapshot): Row => cleanRow(["'" + s.year, s.item, Math.round(s.value * 100) / 100, s.notes]);
/* ---------- الديون ---------- */
export const mapDebt = (r: Row): Debt => ({ id: str(r[0]), date: str(r[1]), dir: str(r[2]) === 'عليا' ? 'عليا' : 'ليا', name: str(r[3]), amount: toNum(r[4]), currency: str(r[5]) === 'دولار' ? 'دولار' : 'جنيه', notes: str(r[6]) });
export const debtRow = (d: Debt): Row => cleanRow([d.id, d.date, d.dir, d.name, d.amount, d.currency, d.notes]); // H (المتبقي) معادلة
export const mapPayment = (r: Row): Payment => ({ id: str(r[0]), debtId: str(r[1]), date: str(r[2]), amount: toNum(r[3]), notes: str(r[4]) });
export const paymentRow = (p: Payment): Row => cleanRow([p.id, p.debtId, p.date, p.amount, p.notes]);
/* ---------- الجمعيات ---------- */
export const mapJamiya = (r: Row): Jamiya => ({
  id: str(r[0]), name: str(r[1]), monthly: toNum(r[2]), months: toNum(r[3]), start: str(r[4]).slice(0, 7),
  turn: toNum(r[5]), fixedName: str(r[6]), received: str(r[7]) === 'نعم', notes: str(r[8])
});
export const jamiyaRow = (j: Jamiya): Row => cleanRow([j.id, j.name, j.monthly, j.months, j.start + '-01', j.turn, j.fixedName, j.received ? 'نعم' : 'لا', j.notes]);

/* ---------- الإعدادات والزكاة ---------- */
export function mapSettings(rows: Row[]): Settings {
  const v = (i: number) => (rows[i] || [])[1];
  return {
    usd: toNum(v(0)), gold24: toNum(v(1)), nisabGrams: toNum(v(3)) || 85, rate: toNum(v(4)) || 0.025, updated: str(v(6)),
    houseWeekly: toNum(v(7)) || 3000, backupFolder: str(v(9)), lastBackup: str(v(10))
  };
}
export function mapZakat(v: Row[], log: Row[]): Zakat {
  const x = v.map(r => r[0]);
  return {
    egp: toNum(x[0]), usd: toNum(x[1]), usdValue: toNum(x[2]), goldGrams24: toNum(x[3]), goldValue: toNum(x[4]),
    assets: toNum(x[5]), debts: toNum(x[6]), base: toNum(x[7]), nisab: toNum(x[8]), status: str(x[9]), amount: toNum(x[10]),
    log: log.filter(nonEmpty).map(r => ({ year: str(r[0]), date: str(r[1]), base: toNum(r[2]), amount: toNum(r[3]), notes: str(r[4]) }))
  };
}

export type RawSheets = Record<string, { header: Row; rows: Row[] } | null>;
export function parseData(d: RawSheets, zakat: Zakat): Data {
  const rows = (n: string) => (d[n] && d[n]!.rows) || [];
  return {
    tx: rows(SH.tx).filter(nonEmpty).map(mapTx),
    fixed: rows(SH.fixed).filter(nonEmpty).map(mapFixed),
    people: rows(SH.people).map(r => str(r[0])).filter(Boolean),
    savings: rows(SH.sav).filter(nonEmpty).map(mapSav),
    assets: rows(SH.assets).filter(nonEmpty).map(mapAsset),
    house: rows(SH.house).filter(nonEmpty).map(mapHouse),
    contrib: rows(SH.contrib).filter(nonEmpty).map(mapContrib),
    weeks: rows(SH.weeks).filter(nonEmpty).map(mapWeek),
    snaps: rows(SH.snaps).filter(nonEmpty).map(mapSnap),
    debts: rows(SH.debts).filter(nonEmpty).map(mapDebt),
    payments: rows(SH.payments).filter(nonEmpty).map(mapPayment),
    jamiyas: rows(SH.jamiyas).filter(nonEmpty).map(mapJamiya),
    settings: mapSettings(rows(SH.settings)),
    zakat
  };
}

export const emptyData = (): Data => ({
  tx: [], fixed: [], people: [], savings: [], assets: [], house: [], contrib: [], weeks: [], snaps: [], debts: [], payments: [], jamiyas: [],
  settings: { usd: 0, gold24: 0, nisabGrams: 85, rate: 0.025, updated: '', houseWeekly: 3000, backupFolder: '', lastBackup: '' },
  zakat: { egp: 0, usd: 0, usdValue: 0, goldGrams24: 0, goldValue: 0, assets: 0, debts: 0, base: 0, nisab: 0, status: '', amount: 0, log: [] }
});
