import {
  ChartColumn,
  House,
  type LucideIcon,
  ReceiptText,
  ShoppingBasket,
  Vault,
} from 'lucide-react';

import { ar } from '@/i18n/ar';

export interface Tab {
  path: string;
  label: string;
  icon: LucideIcon;
}

export const tabs: Tab[] = [
  { path: '/', label: ar.nav.home, icon: House },
  { path: '/house', label: ar.nav.house, icon: ShoppingBasket },
  { path: '/log', label: ar.nav.log, icon: ReceiptText },
  { path: '/wealth', label: ar.nav.wealth, icon: Vault },
  { path: '/reports', label: ar.nav.reports, icon: ChartColumn },
];

/** The add button sits among the tabs, after this many of them. */
export const TABS_BEFORE_ADD = 2;
