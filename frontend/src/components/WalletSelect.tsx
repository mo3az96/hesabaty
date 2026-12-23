import { selectClass } from '@/components/ui/select';
import type { Account, Currency } from '@/lib/types';
import { myWallets } from '@/lib/wallets';

/** My wallets of one currency, and optionally an answer that is no wallet at all. */
export function WalletSelect({
  id,
  accounts,
  currency = 'EGP',
  value,
  onChange,
  none,
}: {
  id: string;
  accounts: Account[];
  currency?: Currency;
  value: number | null;
  onChange: (id: number | null) => void;
  none?: string;
}) {
  return (
    <select
      id={id}
      className={selectClass}
      value={value ?? ''}
      onChange={(event) => onChange(Number(event.target.value) || null)}
    >
      {none && <option value="">{none}</option>}
      {myWallets(accounts, currency, value).map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </select>
  );
}
