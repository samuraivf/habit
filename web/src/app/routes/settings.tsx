import { AppearanceSettings } from '@/components/appearance-settings';
import { AccountSettings } from '@/features/session/components/account-settings';
import { WorkspaceSettings } from '@/features/session/components/workspace-settings';

import { useWorkspace } from '../workspace-context';

export function Settings() {
  const { identity, refreshSession, signOut } = useWorkspace();

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5">
      <WorkspaceSettings identity={identity} onSaved={refreshSession} />
      <AppearanceSettings />
      <AccountSettings
        displayName={identity.displayName}
        signingOut={signOut.pending}
        signOutFailed={signOut.failed}
        onSignOut={signOut.run}
      />
    </div>
  );
}
