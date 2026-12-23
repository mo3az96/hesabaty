import type { Account, Currency } from './types';

export function myWallets(accounts: Account[], currency: Currency = 'EGP', keep?: number | null) {
  return accounts.filter(
    (a) =>
      ['wallet', 'savings'].includes(a.kind) &&
      a.currency === currency &&
      (!a.archived || a.id === keep),
  );
}

export function usualWallet(accounts: Account[], currency: Currency = 'EGP'): number | null {
  const wallets = myWallets(accounts, currency);
  return (wallets.find((a) => a.key === 'drawer') ?? wallets[0])?.id ?? null;
}
