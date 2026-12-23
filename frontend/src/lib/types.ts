import type { ar } from '@/i18n/ar';

export interface Session {
  user: { id: number; name: string; username: string };
}

export type Currency = 'EGP' | 'USD';

export interface Account {
  id: number;
  kind:
    'wallet' | 'savings' | 'house' | 'person' | 'jamiya' | 'project' | 'profit_due' | 'fund_loan';
  key: string | null;
  name: string;
  currency: Currency;
  person_id: number | null;
  archived: boolean;
  balance: string;
}

export interface Summary {
  accounts: Account[];
  month: {
    id: number;
    label: string;
    start_date: string;
    income: string;
    expense: string;
    left: string;
  } | null;
  net_worth: { total: string; lines: Record<string, string>; missing_prices: string[] };
}

export interface Category {
  id: number;
  name: string;
  direction: 'income' | 'expense';
  archived: boolean;
  fixed: boolean;
  automatic: boolean;
}

export interface Person {
  id: number;
  name: string;
  archived: boolean;
}

export type EntryType = 'expense' | 'house_expense' | 'income';

export interface KnownDescription {
  type: EntryType;
  description: string;
  times: number;
  category_id: number | null;
  person_id: number | null;
  account_id: number | null;
  amount: string | null;
}

export interface TransferHabit {
  from: number;
  to: number;
  amounts: string[];
  as_loan: boolean | null;
}

export interface Bootstrap {
  accounts: Account[];
  categories: Category[];
  people: Person[];
  usd: { value: string; at: string } | null;
  descriptions: KnownDescription[];
  transfers: TransferHabit[];
}

export type OperationType = keyof typeof ar.types;

export interface Operation {
  id: number;
  uuid: string;
  type: OperationType;
  is_transfer: boolean;
  date: string;
  description: string | null;
  note: string | null;
  category_id: number | null;
  person_id: number | null;
  version: number;
  input: {
    amount?: string;
    to_amount?: string;
    rate?: string;
    fee?: string;
    account_id?: number;
    to_account_id?: number;
    as_loan?: boolean;
  };
  movements: { account_id: number; amount: string }[];
  effects: {
    scope: 'personal' | 'household';
    direction: 'income' | 'expense';
    amount: string;
  }[];
}

export interface Preview {
  type: OperationType;
  sentence: string | null;
  movements: { account_id: number; before: string; change: string; after: string }[];
  to_amount: string | null;
  rate: string | null;
  warnings: string[];
}
