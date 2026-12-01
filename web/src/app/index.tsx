import { RouterProvider } from '@tanstack/react-router';
import type { RouterHistory } from '@tanstack/react-router';
import { useState } from 'react';

import type { TransportFactory } from '@/lib/api-client';

import { AppProvider } from './provider';
import { createAppRouter } from './router';

export function App({
  transport,
  history,
}: {
  transport: TransportFactory;
  history: RouterHistory;
}) {
  const [router] = useState(() => createAppRouter(history));

  return (
    <AppProvider transport={transport}>
      <RouterProvider router={router} />
    </AppProvider>
  );
}
