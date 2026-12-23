import { ar } from '@/i18n/ar';
import { formatAmount } from '@/lib/money';
import type { Currency } from '@/lib/types';
import { cn } from '@/lib/utils';

/** An amount, always written left to right so that the minus sign stays in front. */
export function Money({
  value,
  currency = 'EGP',
  className,
}: {
  value: string;
  currency?: Currency;
  className?: string;
}) {
  return (
    <span className={cn('whitespace-nowrap font-extrabold tabular-nums', className)}>
      <bdi dir="ltr">{formatAmount(value)}</bdi>
      <span className="ms-1 text-[0.65em] font-semibold text-muted-foreground">
        {ar.currency[currency]}
      </span>
    </span>
  );
}
