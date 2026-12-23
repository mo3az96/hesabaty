import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Two or three alternatives side by side. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-lg bg-muted p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'h-11 flex-1 rounded-md px-2 font-bold',
            focus,
            value === key ? 'bg-card text-primary' : 'text-muted-foreground',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'min-h-11 max-w-full rounded-full border px-4 py-1.5 text-start font-semibold',
        focus,
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-input bg-card hover:bg-accent',
      )}
    >
      {children}
    </button>
  );
}
