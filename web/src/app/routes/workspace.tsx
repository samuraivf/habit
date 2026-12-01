import { QueryClientProvider } from '@tanstack/react-query';
import { Outlet } from '@tanstack/react-router';
import { useMemo } from 'react';

import { sessionInterceptor } from '@/features/session/api/session-interceptor';
import { SessionNotice } from '@/features/session/components/session-notice';
import { useReloadAfterSignIn } from '@/features/session/hooks/use-reload-after-sign-in';
import { useSignOut } from '@/features/session/hooks/use-sign-out';
import { useWorkspaceToday } from '@/features/session/hooks/use-workspace-today';
import type { SignedIn } from '@/features/session/types';
import { useIsolatedQueryClient } from '@/hooks/use-isolated-query-client';
import { useShownBusy } from '@/hooks/use-shown-busy';
import { createClients } from '@/lib/api-client';
import { useTransport } from '@/lib/api-context';
import { ClientsProvider } from '@/lib/api-provider';

import { AppShell } from '../layout/app-shell';
import { WorkspaceContext } from '../workspace-context';

export function Workspace({ session }: { session: SignedIn }) {
  const transport = useTransport();
  const queryClient = useIsolatedQueryClient();
  const today = useWorkspaceToday(session.identity.timeZone);
  const signOut = useSignOut(session, queryClient);
  const signingOut = useShownBusy(signOut.isPending);
  const { csrfToken } = session.identity;
  const { expire } = session;

  useReloadAfterSignIn(session.expired, queryClient);

  const clients = useMemo(
    () => createClients(transport([sessionInterceptor(csrfToken, expire)])),
    [transport, csrfToken, expire],
  );

  const workspace = {
    identity: session.identity,
    today,
    sessionExpired: session.expired,
    notice:
      session.unverified && !session.expired ? (
        <SessionNotice expired={false} onCheck={session.check} />
      ) : null,
    refreshSession: session.refresh,
    signOut: {
      pending: signingOut,
      failed: signOut.isError,
      run: () => {
        if (!signOut.isPending) {
          signOut.mutate();
        }
      },
    },
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ClientsProvider clients={clients}>
        <WorkspaceContext value={workspace}>
          <AppShell
            hidden={session.expired}
            notice={
              session.unverified && (
                <SessionNotice expired={session.expired} onCheck={session.check} />
              )
            }
          >
            <Outlet />
          </AppShell>
        </WorkspaceContext>
      </ClientsProvider>
    </QueryClientProvider>
  );
}
