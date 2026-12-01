import type { QueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

export function useReloadAfterSignIn(expired: boolean, queryClient: QueryClient) {
  const wasExpired = useRef(expired);

  useEffect(() => {
    if (wasExpired.current && !expired) {
      void queryClient.refetchQueries({ predicate: (query) => query.state.status === 'error' });
    }

    wasExpired.current = expired;
  }, [expired, queryClient]);
}
