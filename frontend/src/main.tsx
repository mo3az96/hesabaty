import '@fontsource/cairo/400.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/app/App';
import { startOffline } from '@/lib/offline/start';
import { queryClient } from '@/lib/queryClient';
import { applyTheme } from '@/lib/theme';
import { startUpdates } from '@/lib/update';

applyTheme();
startUpdates();

void startOffline(queryClient).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
