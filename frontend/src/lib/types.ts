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
