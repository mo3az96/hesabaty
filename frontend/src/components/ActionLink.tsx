import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** A link that looks like the buttons beside it. */
export function ActionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-lg bg-accent px-2 text-center font-bold text-accent-foreground hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  );
}
