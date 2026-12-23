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

/** On the phone the add button is in the middle of the bar, and the reports are in the header. */
const inBar = tabs.filter((tab) => tab.path !== '/reports');
export const barTabs = { before: inBar.slice(0, 2), after: inBar.slice(2) };
