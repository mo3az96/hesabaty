import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** A label with its value at the other end. */
export function Row({
  label,
  children,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', className)}>
      <dt className="min-w-0 text-muted-foreground">{label}</dt>
      <dd className="shrink-0">{children}</dd>
    </div>
  );
}
