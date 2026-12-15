export type TxType = 'دخل' | 'مصروف';
export type TxCat = 'عادي' | 'ثابت';
export type SavType = 'جنيه' | 'دولار' | 'دهب';
export type SavAction = 'إضافة' | 'سحب';
export type Currency = 'جنيه' | 'دولار';
export type AssetType = 'أرض' | 'بيزنس';
export type HouseKind = 'مساهمة' | 'مصروف';
export type DebtDir = 'ليا' | 'عليا';
export type Cell = string | number | boolean;
export type Row = Cell[];

export interface Tx { id: string; date: string; type: TxType; cat: TxCat; desc: string; amount: number; person: string; notes: string }
export interface Fixed { name: string; amount: number; person: string; active: boolean; notes: string; kind: TxType }
export interface Saving {
  id: string; date: string; type: SavType; action: SavAction; qty: number; karat: number | '';
  place: string; desc: string; image: string; notes: string; cost: number; group: string;
}
export interface Asset {
  id: string; name: string; type: AssetType; share: number | ''; value: number; zakatValue: number;
  place: string; image: string; updated: string; notes: string; currency: Currency;
}
export interface HouseEntry { id: string; date: string; kind: HouseKind; desc: string; amount: number; who: string; notes: string }
export interface Contributor { name: string; amount: number; me: boolean; notes: string }
export interface WeekAnchor { start: string; notes: string }
export interface Snapshot { year: string; item: string; value: number; notes: string }
export interface Debt { id: string; date: string; dir: DebtDir; name: string; amount: number; currency: Currency; notes: string }
export interface Payment { id: string; debtId: string; date: string; amount: number; notes: string }
export interface Jamiya {
  id: string; name: string; monthly: number; months: number; start: string; // yyyy-mm
  turn: number; fixedName: string; received: boolean; notes: string;
}
export interface Settings {
  usd: number; gold24: number; nisabGrams: number; rate: number; updated: string;
  houseWeekly: number; backupFolder: string; lastBackup: string;
}
export interface ZakatLog { year: string; date: string; base: number; amount: number; notes: string }
export interface Zakat {
  egp: number; usd: number; usdValue: number; goldGrams24: number; goldValue: number;
  assets: number; debts: number; base: number; nisab: number; status: string; amount: number; log: ZakatLog[];
}
export interface Data {
  tx: Tx[]; fixed: Fixed[]; people: string[]; savings: Saving[]; assets: Asset[]; house: HouseEntry[];
  contrib: Contributor[]; weeks: WeekAnchor[]; snaps: Snapshot[]; debts: Debt[]; payments: Payment[];
  jamiyas: Jamiya[]; settings: Settings; zakat: Zakat;
}
export interface Prices { usd: number; gold24: number }
