import { SessionLoading } from '@/features/session/components/session-loading';
import { SessionUnavailable } from '@/features/session/components/session-unavailable';
import { SignIn } from '@/features/session/components/sign-in';
import { useSession } from '@/features/session/hooks/use-session';

import { Workspace } from './workspace';

export function Root() {
  const session = useSession();

  switch (session.status) {
    case 'loading': {
      return <SessionLoading />;
    }
    case 'unavailable': {
      return <SessionUnavailable onRetry={session.check} />;
    }
    case 'signed-out': {
      return <SignIn />;
    }
    case 'signed-in': {
      return <Workspace key={session.identity.workspaceId} session={session} />;
    }
    default: {
      const unknown: never = session;

      return unknown;
    }
  }
}
