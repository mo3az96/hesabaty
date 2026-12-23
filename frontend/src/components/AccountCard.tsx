import { Money } from '@/components/Money';
import { isNegative } from '@/lib/money';
import type { Account } from '@/lib/types';
import { cn } from '@/lib/utils';

export function AccountCard({
  account,
  selected,
  onClick,
}: {
  account: Account;
  selected?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'min-h-16 min-w-0 rounded-lg border bg-card p-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected ? 'border-primary bg-accent ring-1 ring-primary' : 'hover:bg-accent/50',
      )}
    >
      <span className="block truncate text-sm font-semibold text-muted-foreground">
        {account.name}
      </span>
      <Money
        value={account.balance}
        currency={account.currency}
        className={cn('text-lg', isNegative(account.balance) && 'text-expense')}
      />
    </button>
  );
}
