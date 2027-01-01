import { ArrowRight, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, NavLink, Outlet } from 'react-router-dom';

import { Failed, Loading } from '@/components/States';
import { StatusBar } from '@/features/outbox/StatusBar';
import { ar } from '@/i18n/ar';
import { useSessionQuery } from '@/lib/session';
import { cn } from '@/lib/utils';

export const iconButton =
  'flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30 [&_svg]:size-6';

/** The two icons on either side of the headline. */
export function TopIcons({ children }: { children?: ReactNode }) {
  return (
    <div className="-mx-2 -mb-10 flex h-11 justify-between">
      <span>{children}</span>
      <Link to="/settings" aria-label={ar.nav.settings} className={iconButton}>
        <Settings />
      </Link>
    </div>
  );
}

export function BackTo({ title }: { title: string }) {
  return (
    <header className="-ms-2 mb-3 flex items-center gap-1">
      <Link to="/" aria-label={ar.nav.back} className={iconButton}>
        <ArrowRight />
      </Link>
      <h1 className="text-xl font-extrabold">{title}</h1>
    </header>
  );
}

const tabs = [
  ['/', ar.nav.notebook],
  ['/holdings', ar.nav.owned],
] as const;

export function AppLayout() {
  const session = useSessionQuery();
  const page = 'mx-auto max-w-[520px] px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)]';

  if (session.isPending)
    return (
      <div className={page}>
        <Loading />
      </div>
    );
  if (session.isLoadingError)
    return (
      <div className={page}>
        <Failed error={session.error} onRetry={() => void session.refetch()} />
      </div>
    );
  if (!session.data) return <Navigate to="/login" replace />;

  return (
    <>
      <main className={cn(page, 'pb-[calc(var(--bottom-nav)+2rem)]')}>
        <StatusBar />
        <Outlet />
      </main>
      <nav
        aria-label={ar.nav.label}
        className="fixed inset-x-0 bottom-0 z-30 flex h-[var(--bottom-nav)] justify-center border-t bg-card pb-[env(safe-area-inset-bottom)]"
      >
        {tabs.map(([path, label]) => (
          <NavLink
            key={path}
            to={path}
            end
            className={({ isActive }) =>
              cn(
                'flex max-w-[260px] flex-1 items-center justify-center border-t-[3px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground',
              )
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
