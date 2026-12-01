import type { Clients } from '@/lib/api-client';

import type { Identity, WorkspaceSettings } from '../types';
import { fromDayOfWeek, toDayOfWeek } from '../utils/weekdays';

export const sessionKey = ['session'] as const;

export async function loadIdentity(
  client: Clients['session'],
  signal: AbortSignal,
): Promise<Identity> {
  const { session } = await client.getSession({}, { signal });

  if (!session?.workspace) {
    throw new Error('The server returned an incomplete session.');
  }

  return {
    displayName: session.displayName,
    csrfToken: session.csrfToken,
    workspaceId: session.workspace.id,
    timeZone: session.workspace.timeZone,
    weekStart: fromDayOfWeek(session.workspace.weekStart),
  };
}

export async function updateWorkspace(
  client: Clients['session'],
  change: Partial<WorkspaceSettings>,
): Promise<void> {
  await client.updateWorkspace({
    ...(change.timeZone === undefined ? {} : { timeZone: change.timeZone }),
    ...(change.weekStart === undefined ? {} : { weekStart: toDayOfWeek(change.weekStart) }),
  });
}

export async function signOut(csrfToken: string): Promise<void> {
  const response = await fetch('/auth/logout', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken },
  });

  if (!response.ok && response.status !== 401) {
    throw new Error('Sign out failed. Please try again.');
  }
}
