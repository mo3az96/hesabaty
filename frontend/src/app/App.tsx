import { DirectionProvider } from '@radix-ui/react-direction';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Hammer } from 'lucide-react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';

import { AppLayout } from '@/components/layout/AppLayout';
import { Empty } from '@/components/States';
import { LoginPage } from '@/features/auth/LoginPage';
import { ar } from '@/i18n/ar';
import { setUnauthenticatedHandler } from '@/lib/api';
import { sessionKey } from '@/lib/session';
import { HomePage } from '@/pages/HomePage';
import { SettingsPage } from '@/pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, networkMode: 'always' } },
});

// A session that ended while the app was open leads back to the login page.
setUnauthenticatedHandler(() => {
  if (queryClient.getQueryData(sessionKey)) queryClient.setQueryData(sessionKey, null);
});

const soon = <Empty icon={Hammer} text={ar.common.soon} />;

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/settings', element: <SettingsPage /> },
      ...['/house', '/log', '/wealth', '/reports', '/add'].map((path) => ({ path, element: soon })),
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export function App() {
  return (
    <DirectionProvider dir="rtl">
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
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
