import type { ReactNode } from 'react';

import { formatAmount } from '@/lib/money';

/** The one number the screen is about. It shrinks rather than leave the screen. */
export function Headline({
  title,
  value,
  size,
  children,
}: {
  title: string;
  value: string | undefined;
  size: number;
  children?: ReactNode;
}) {
  const text = value === undefined ? '…' : formatAmount(value);
  return (
    <div className="pb-3.5 text-center">
      <h1 className="font-semibold text-muted-foreground">{title}</h1>
      <p className="font-extrabold leading-tight tabular-nums">
        <bdi
          dir="ltr"
          style={{ fontSize: `min(${size}px, calc((100vw - 2rem) / ${text.length * 0.62}))` }}
        >
          {text}
        </bdi>
      </p>
      {children}
    </div>
  );
}
