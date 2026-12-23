import { ChartColumn, Plus, Settings } from 'lucide-react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';

import { type Tab, barTabs, tabs } from '@/app/navigation';
import { Failed, Loading } from '@/components/States';
import { StatusBar } from '@/features/outbox/StatusBar';
import { ar } from '@/i18n/ar';
import { useSessionQuery } from '@/lib/session';
import { cn } from '@/lib/utils';

const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

const slot = cn(
  'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs font-bold',
  focus,
);

function BarTab({ path, label, icon: Icon }: Tab) {
  return (
    <NavLink
      to={path}
      end={path === '/'}
      className={({ isActive }) => cn(slot, isActive ? 'text-primary' : 'text-muted-foreground')}
    >
      <Icon className="size-6" />
      <span className="max-w-full truncate">{label}</span>
    </NavLink>
  );
}

function BottomBar() {
  return (
    <nav
      aria-label={ar.nav.label}
      className="fixed inset-x-0 bottom-0 z-30 flex h-[var(--bottom-nav)] border-t bg-card px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {barTabs.before.map((tab) => (
        <BarTab key={tab.path} {...tab} />
      ))}
      <NavLink
        to="/add"
        className={({ isActive }) => cn(slot, isActive ? 'text-primary' : 'text-muted-foreground')}
      >
        {/* A little larger than the icons beside it, but it takes the same room, so all of them line up. */}
        <span className="-my-0.5 flex size-7 items-center justify-center rounded-[0.5rem] bg-primary text-primary-foreground">
          <Plus className="size-5" strokeWidth={2.5} />
        </span>
        <span className="max-w-full truncate">{ar.nav.add}</span>
      </NavLink>
      {barTabs.after.map((tab) => (
        <BarTab key={tab.path} {...tab} />
      ))}
    </nav>
  );
}

function SideBar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-1 border-e bg-card p-3 md:flex">
      <p className="px-3 py-4 text-2xl font-extrabold text-primary">{ar.appName}</p>
      <Link
        to="/add"
        className="mb-3 flex h-11 items-center justify-center gap-2 rounded-lg bg-primary font-bold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        <Plus className="size-5" />
        {ar.nav.add}
      </Link>
      {[...tabs, { path: '/settings', label: ar.nav.settings, icon: Settings }].map(
        ({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              cn(
                'flex h-11 items-center gap-3 rounded-lg px-3 font-bold',
                focus,
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-muted',
              )
            }
          >
            <Icon className="size-5" />
            {label}
          </NavLink>
        ),
      )}
    </aside>
  );
}

const titles: Record<string, string> = {
  ...Object.fromEntries(tabs.map((tab) => [tab.path, tab.label])),
  '/': ar.appName,
  '/add': ar.nav.add,
  '/transfer': ar.transfer.title,
  '/settings': ar.nav.settings,
  '/payday': ar.payday.title,
  '/settings/contributors': ar.contributors.title,
  '/settings/fixed': ar.fixed.title,
  '/settings/months': ar.months.title,
  '/settings/wallets': ar.manage.wallets,
  '/settings/categories': ar.manage.categories,
  '/settings/people': ar.manage.people,
  '/settings/prices': ar.prices.title,
  '/wealth/gold': ar.gold.title,
  '/wealth/project': ar.project.title,
  '/wealth/zakat': ar.zakat.title,
  '/outbox': ar.outbox.title,
  '/uncategorised': ar.manage.uncategorised,
};

export function AppLayout() {
  const { pathname } = useLocation();
  const session = useSessionQuery();

  if (session.isPending)
    return (
      <div className="mx-auto max-w-2xl p-4 pt-20">
        <Loading />
      </div>
    );
  if (session.isLoadingError)
    return (
      <div className="mx-auto max-w-2xl p-4 pt-20">
        <Failed error={session.error} onRetry={() => void session.refetch()} />
      </div>
    );
  if (!session.data) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-screen">
      <SideBar />
      <div className="min-w-0 flex-1 pb-[calc(var(--bottom-nav)+1.5rem)]">
        <header className="sticky top-0 z-20 bg-background pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4 md:h-20">
            <h1 className="text-xl font-extrabold md:text-2xl">
              {titles[pathname] ??
                (pathname.startsWith('/setup')
                  ? ar.setup.title
                  : pathname.startsWith('/wealth/people')
                    ? ar.manage.people
                    : pathname.startsWith('/wealth/zakat')
                      ? ar.zakat.title
                      : ar.common.edit)}
            </h1>
            <nav aria-label={ar.nav.more} className="-me-2 flex md:hidden">
              {(
                [
                  ['/reports', ar.nav.reports, ChartColumn],
                  ['/settings', ar.nav.settings, Settings],
                ] as const
              ).map(([path, label, Icon]) => (
                <NavLink
                  key={path}
                  to={path}
                  aria-label={label}
                  className={({ isActive }) =>
                    cn(
                      'flex size-11 items-center justify-center rounded-lg hover:bg-muted',
                      focus,
                      isActive ? 'text-primary' : 'text-muted-foreground',
                    )
                  }
                >
                  <Icon className="size-6" />
                </NavLink>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-2xl px-4 pt-1">
          <StatusBar />
          <Outlet />
        </main>
      </div>
      <BottomBar />
    </div>
  );
}
