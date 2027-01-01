import { forwardRef } from 'react';

import { Input } from '@/components/ui/input';
import { cleanAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

interface Props {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  places?: number;
  className?: string;
  'aria-label'?: string;
  placeholder?: string;
}

/** Opens the numeric keypad and accepts Arabic digits. */
export const AmountInput = forwardRef<HTMLInputElement, Props>(
  ({ value, onChange, places = 2, className, placeholder = '0', ...props }, ref) => (
    <Input
      ref={ref}
      {...props}
      dir="ltr"
      inputMode="decimal"
      enterKeyHint="done"
      autoComplete="off"
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(cleanAmount(event.target.value, places))}
      className={cn('text-center text-lg font-bold tabular-nums', className)}
    />
  ),
);
AmountInput.displayName = 'AmountInput';
