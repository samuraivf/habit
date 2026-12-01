import { QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

export function useIsolatedQueryClient(): QueryClient {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { networkMode: 'always' } },
      }),
  );

  useEffect(
    () => () => {
      void client.cancelQueries();
      client.clear();
    },
    [client],
  );

  return client;
}
