import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { useThemeSync } from '@/hooks/use-theme';
import type { TransportFactory } from '@/lib/api-client';
import { TransportProvider } from '@/lib/api-provider';

export function AppProvider({
  transport,
  children,
}: {
  transport: TransportFactory;
  children: ReactNode;
}) {
  const [queryClient] = useState(() => new QueryClient());

  useThemeSync();

  return (
    <QueryClientProvider client={queryClient}>
      <TransportProvider transport={transport}>{children}</TransportProvider>
    </QueryClientProvider>
  );
}
