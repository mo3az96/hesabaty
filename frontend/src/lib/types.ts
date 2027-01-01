export interface Session {
  user: { id: number; name: string; username: string };
}

export type Ledger = 'me' | 'house';
export type ByLedger<T> = Record<Ledger, T>;

/** Amounts are decimal strings. Minus went out, plus came in. */
export interface NewLine {
  uuid: string;
  ledger: Ledger;
  date: string;
  description: string;
  amount: string;
  /** Moved from or to the drawer: neither income nor spending. */
  is_drawer: boolean;
  person_id: number | null;
}

export interface Line extends NewLine {
  version: number;
  /** Still on the phone only. */
  waiting?: boolean;
}

export interface Person {
  id: number;
  name: string;
  archived: boolean;
}

/** One month of both ledgers. */
export interface Notebook {
  month: string;
  first_month: string | null;
  balances: ByLedger<string>;
  /** What the months before left. */
  carried: ByLedger<string>;
  lines: Line[];
  people: Person[];
  descriptions: ByLedger<string[]>;
}

export type HoldingType = 'amount' | 'dollar' | 'gold';

export interface Holding {
  id: number;
  name: string;
  type: HoldingType;
  quantity: string;
  karat: number | null;
  counts_for_zakat: boolean;
  sort: number;
  updated_on: string;
  /** Null while its price is not known. */
  value: string | null;
  price: { rate: string; fixed: boolean; source: string; on: string } | null;
}

export interface Owned {
  cash: string;
  cash_counts: boolean;
  holdings: Holding[];
  nisab: string | null;
  /** By month. */
  spent: ByLedger<Record<string, string>>;
}
