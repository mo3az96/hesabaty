import { forwardRef } from 'react';

import { Input } from '@/components/ui/input';
import { cleanAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  places?: number;
  signed?: boolean;
  /** The one number the screen is about. */
  big?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}

/** Opens the numeric keypad and accepts Arabic digits. */
export const AmountInput = forwardRef<HTMLInputElement, Props>(
  (
    { value, onChange, places = 2, signed = false, big, invalid, placeholder = '0', ...props },
    ref,
  ) => (
    <Input
      ref={ref}
      {...props}
      dir="ltr"
      // A signed amount needs the minus key, which the numeric keypad of a phone does not have.
      inputMode={signed ? 'text' : 'decimal'}
      autoComplete="off"
      placeholder={placeholder}
      aria-invalid={invalid}
      value={value}
      onChange={(event) => onChange(cleanAmount(event.target.value, places, signed))}
      className={cn(
        'text-start font-bold tabular-nums',
        big && 'h-16 text-center text-4xl font-extrabold',
      )}
    />
  ),
);
AmountInput.displayName = 'AmountInput';
