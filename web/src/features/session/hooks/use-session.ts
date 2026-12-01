import { Code } from '@connectrpc/connect';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import { createClients, hasCode } from '@/lib/api-client';
import { useTransport } from '@/lib/api-context';

import { loadIdentity, sessionKey } from '../api/session';
import type { Identity, SessionState } from '../types';

export function useSession(): SessionState {
  const queryClient = useQueryClient();
  const transport = useTransport();
  const client = useMemo(() => createClients(transport([])).session, [transport]);
  const [invalidatedToken, setInvalidatedToken] = useState<string | null>(null);

  const session = useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }): Promise<Identity | null> => {
      try {
        return await loadIdentity(client, signal);
      } catch (error: unknown) {
        const previous = queryClient.getQueryData<Identity | null>(sessionKey);

        if (previous && hasCode(error, Code.Unauthenticated)) {
          setInvalidatedToken(previous.csrfToken);
        }

        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: 'always',
  });

  const { refetch } = session;
  const csrfToken = session.data?.csrfToken;

  const check = useCallback(() => {
    void refetch();
  }, [refetch]);

  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const expire = useCallback(() => {
    setInvalidatedToken(csrfToken ?? null);
    void refetch();
  }, [csrfToken, refetch]);

  const forget = useCallback(async () => {
    await queryClient.cancelQueries({ queryKey: sessionKey });
    queryClient.setQueryData(sessionKey, null);
  }, [queryClient]);

  const expired =
    hasCode(session.error, Code.Unauthenticated) ||
    (csrfToken !== undefined && csrfToken === invalidatedToken);

  if (session.data) {
    return {
      status: 'signed-in',
      identity: session.data,
      expired,
      unverified: session.error !== null,
      check,
      refresh,
      expire,
      forget,
    };
  }

  if (expired || session.data === null) {
    return { status: 'signed-out' };
  }

  if (session.isPending) {
    return { status: 'loading' };
  }

  return { status: 'unavailable', check };
}
