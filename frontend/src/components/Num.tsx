import { formatAmount, isPositive } from '@/lib/money';
import { cn } from '@/lib/utils';

/** An amount, always written left to right so that the sign stays in front. */
export function Num({
  value,
  signed,
  className,
}: {
  value: string;
  /** Writes a plus too, in the colour of income. */
  signed?: boolean;
  className?: string;
}) {
  const plus = signed && isPositive(value);
  return (
    <bdi
      dir="ltr"
      className={cn('whitespace-nowrap font-bold tabular-nums', plus && 'text-income', className)}
    >
      {plus && '+'}
      {formatAmount(value)}
    </bdi>
  );
}
