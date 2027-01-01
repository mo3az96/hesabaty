import type { ReactNode } from 'react';

/** A block that stays closed until it is wanted. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group mt-3.5 rounded-lg border bg-card px-3.5">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden
          className="ms-auto text-2xl after:content-['+'] group-open:after:content-['−']"
        />
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}
