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
  week: HouseWeek | null;
  /** Ids of the fixed items not paid yet this month. */
  unpaid: number[];
  reminders: {
    kind:
      | 'setup'
      | 'payday'
      | 'week'
      | 'shortfall'
      | 'jamiya'
      | 'payout'
      | 'backup'
      | 'loan'
      | 'price_jump'
      | 'price_stale'
      | 'gold_gap';
    amount?: string;
    name?: string;
    account_id?: string;
  }[];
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

export interface Contributor {
  id: number;
  name: string;
  amount: string;
  is_me: boolean;
  archived: boolean;
}

export interface FixedItem {
  id: number;
  name: string;
  amount: string;
  category_id: number | null;
  person_id: number | null;
  account_id: number | null;
  archived: boolean;
}

export interface HouseWeek {
  start: string;
  end: string;
  days: number;
  mode: 'full' | 'prorated' | 'custom';
  budget: string | null;
  started: boolean;
  spent: string;
  left: string | null;
  current: boolean;
  days_left: number | null;
}

export interface Household {
  weekly_budget: string | null;
  drawer: string;
  week: string;
  loan: string;
  month: {
    id: number;
    label: string;
    start_date: string;
    previous: number | null;
    next: number | null;
  } | null;
  weeks: HouseWeek[];
  plan: { cost: string; expected: string; difference: string; carried: string } | null;
  contributions: {
    id: number;
    name: string;
    is_me: boolean;
    amount: string;
    received: string;
  }[];
}

export interface Bootstrap {
  accounts: Account[];
  categories: Category[];
  people: Person[];
  contributors: Contributor[];
  fixed_items: FixedItem[];
  weekly_budget: string | null;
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
  contributor_id: number | null;
  fixed_item_id: number | null;
  version: number;
  input: {
    amount?: string;
    to_amount?: string;
    rate?: string;
    fee?: string;
    account_id?: number;
    to_account_id?: number;
    as_loan?: boolean;
    reinvested?: string;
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

export interface Month {
  id: number;
  label: string;
  start_date: string;
}

export interface GoldLot {
  operation_id: number;
  version: number;
  date: string;
  storage_place: string | null;
  account_id: number | null;
  opening: boolean;
  sold: boolean;
  cost: string;
  value: string | null;
  gain: string | null;
  pieces: { id: number; karat: number; weight: string; left: string; description: string | null }[];
}

export interface Jamiya {
  id: number;
  account_id: number;
  name: string;
  instalment: string;
  months: number;
  start_month: string;
  my_turn: number;
  payout: string | null;
  fed_by_profit: boolean;
  paid_before: number;
  received_before: boolean;
  total_payout: string;
  paid: string;
  received: string;
  remaining: string;
  payout_month: string;
  last_month: string;
  months_left: number;
  payout_due: boolean;
}

export interface Asset {
  id: number;
  name: string;
  share_percent: string;
  note: string | null;
  total_value: string;
  share_value: string;
  date: string | null;
  history: { date: string; total_value: string; share_value: string }[];
}

export interface Wealth {
  gold: {
    lots: GoldLot[];
    total: { cost: string; value: string | null; gain: string | null; fine: string };
    sales: { operation_id: number; date: string; weight: string; proceeds: string; gain: string }[];
  };
  project: {
    rate: string | null;
    earning: string;
    this_year: string;
    next_profit: string;
    next_date: string;
    deposits: { date: string; amount: string; earns_from: string }[];
  };
  people: PersonAccount[];
  jamiyas: Jamiya[];
  assets: Asset[];
}

export interface Setup {
  opening_date: string;
  done: boolean;
  profit_rate: string | null;
  /** Opening balances by account id. */
  balances: Record<string, string>;
}

export interface PersonAccount {
  id: number;
  name: string;
  currency: Currency;
  balance: string;
  is_loan: boolean;
  due_date: string | null;
  loan: { amount: string; repaid: string } | null;
}

export type PriceKind = 'usd_egp' | 'gold_24k';

export interface PriceInfo {
  value: string | null;
  at: string | null;
  source: string | null;
  fixed: boolean;
  stale: boolean;
  pending: { value: string; source: string; at: string } | null;
  history: { date: string; value: string }[];
}

export interface Prices {
  usd: PriceInfo;
  gold: PriceInfo & {
    value_21: string | null;
    gap: { percent: string; at: string } | null;
    gap_is_old: boolean;
  };
}

export interface Statement {
  data: Operation[];
  /** By operation id: what it changed, and the balance after it. */
  lines: Record<string, { change: string; balance: string }>;
  more: boolean;
}
