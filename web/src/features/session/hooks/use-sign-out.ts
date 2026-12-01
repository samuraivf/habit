import { useMutation } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';

import { signOut } from '../api/session';
import type { SignedIn } from '../types';

export function useSignOut(session: SignedIn, queryClient: QueryClient) {
  return useMutation({
    meta: { ownStatus: true },
    mutationFn: async () => {
      await signOut(session.identity.csrfToken);
      await queryClient.cancelQueries();
      queryClient.clear();
      await session.forget();
    },
  });
}
