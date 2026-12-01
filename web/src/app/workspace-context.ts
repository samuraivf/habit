import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

import type { Identity } from '@/features/session/types';

type WorkspaceContextValue = {
  identity: Identity;
  today: string;
  sessionExpired: boolean;
  notice: ReactNode;
  refreshSession: () => Promise<void>;
  signOut: SignOutState;
};

type SignOutState = {
  pending: boolean;
  failed: boolean;
  run: () => void;
};

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const workspace = useContext(WorkspaceContext);

  if (!workspace) {
    throw new Error('WorkspaceProvider is missing.');
  }

  return workspace;
}
