import { DirectionProvider } from '@radix-ui/react-direction';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';

import { AppLayout } from '@/components/layout/AppLayout';
import { ConfirmHost } from '@/components/ConfirmHost';
import { LoginPage } from '@/features/auth/LoginPage';
import { setUnauthenticatedHandler } from '@/lib/api';
import { sessionKey } from '@/lib/session';
import { AddPage } from '@/pages/AddPage';
import { EditPage } from '@/pages/EditPage';
import { GoldPage } from '@/pages/GoldPage';
import { HomePage } from '@/pages/HomePage';
import { HousePage } from '@/pages/HousePage';
import { LogPage } from '@/pages/LogPage';
import { CategoriesPage, PeoplePage, UncategorisedPage, WalletsPage } from '@/pages/ManagePages';
import { MonthsPage } from '@/pages/MonthsPage';
import { ContributorsPage, FixedItemsPage } from '@/pages/MonthlyLists';
import { PaydayPage } from '@/pages/PaydayPage';
import { PersonPage } from '@/pages/PersonPage';
import { PricesPage } from '@/pages/PricesPage';
import { ProjectPage } from '@/pages/ProjectPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SetupPage, SetupStepPage } from '@/pages/SetupPage';
import { TransferPage } from '@/pages/TransferPage';
import { WealthPage } from '@/pages/WealthPage';
import { ZakatPage } from '@/pages/ZakatPage';
import { ZakatYearPage } from '@/pages/ZakatYearPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, networkMode: 'always' } },
});

// A session that ended while the app was open leads back to the login page.
setUnauthenticatedHandler(() => {
  if (queryClient.getQueryData(sessionKey)) queryClient.setQueryData(sessionKey, null);
});

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/add', element: <AddPage /> },
      { path: '/transfer', element: <TransferPage /> },
      { path: '/edit/:id', element: <EditPage /> },
      { path: '/log', element: <LogPage /> },
      { path: '/wealth', element: <WealthPage /> },
      { path: '/uncategorised', element: <UncategorisedPage /> },
      { path: '/settings/wallets', element: <WalletsPage /> },
      { path: '/settings/categories', element: <CategoriesPage /> },
      { path: '/settings/people', element: <PeoplePage /> },
      { path: '/wealth/gold', element: <GoldPage /> },
      { path: '/wealth/project', element: <ProjectPage /> },
      { path: '/wealth/people/:id', element: <PersonPage /> },
      { path: '/settings/prices', element: <PricesPage /> },
      { path: '/setup', element: <SetupPage /> },
      { path: '/setup/:step', element: <SetupStepPage /> },
      { path: '/house', element: <HousePage /> },
      { path: '/payday', element: <PaydayPage /> },
      { path: '/settings/contributors', element: <ContributorsPage /> },
      { path: '/settings/fixed', element: <FixedItemsPage /> },
      { path: '/settings/months', element: <MonthsPage /> },
      { path: '/reports', element: <ReportsPage /> },
      { path: '/wealth/zakat', element: <ZakatPage /> },
      { path: '/wealth/zakat/:id', element: <ZakatYearPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export function App() {
  return (
    <DirectionProvider dir="rtl">
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <ConfirmHost />
        <Toaster
          position="top-center"
          dir="rtl"
          richColors
          toastOptions={{ className: '!font-sans !text-base' }}
        />
      </QueryClientProvider>
    </DirectionProvider>
  );
}
