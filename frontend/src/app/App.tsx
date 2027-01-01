import { DirectionProvider } from '@radix-ui/react-direction';
import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';

import { AppLayout } from '@/components/layout/AppLayout';
import { ConfirmHost } from '@/components/ConfirmHost';
import { LoginPage } from '@/features/auth/LoginPage';
import { setUnauthenticatedHandler } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { sessionKey } from '@/lib/session';
import { HoldingsPage } from '@/pages/HoldingsPage';
import { NotebookPage } from '@/pages/NotebookPage';
import { SettingsPage } from '@/pages/SettingsPage';

// A session that ended while the app was open leads back to the login page.
setUnauthenticatedHandler(() => {
  if (queryClient.getQueryData(sessionKey)) queryClient.setQueryData(sessionKey, null);
});

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <NotebookPage /> },
      { path: '/holdings', element: <HoldingsPage /> },
      { path: '/settings', element: <SettingsPage /> },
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
        {/* At the top: while I go on writing, the keyboard covers the bottom of the screen. */}
        <Toaster
          position="top-center"
          dir="rtl"
          richColors
          toastOptions={{
            className: '!font-sans !text-base',
            actionButtonStyle: { height: 36, padding: '0 14px', fontSize: 16, fontWeight: 700 },
          }}
        />
      </QueryClientProvider>
    </DirectionProvider>
  );
}
