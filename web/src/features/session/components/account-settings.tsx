import { LogOut } from 'lucide-react';
import { useId } from 'react';

import { RetryAlert } from '@/components/retry-alert';
import { Button } from '@/components/ui/button';

type AccountSettingsProps = {
  displayName: string;
  signingOut: boolean;
  signOutFailed: boolean;
  onSignOut: () => void;
};

export function AccountSettings({
  displayName,
  signingOut,
  signOutFailed,
  onSignOut,
}: AccountSettingsProps) {
  const id = useId();

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="bg-card shadow-e1 flex flex-col gap-4 rounded-xl border p-5 sm:p-6"
    >
      <h2 id={`${id}-title`} className="ty-h3">
        Account
      </h2>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="min-w-0 font-medium wrap-anywhere">{displayName}</span>
          <span className="ty-sm text-muted-foreground">Signed in with Google</span>
        </div>

        <Button variant="secondary" aria-busy={signingOut} onClick={onSignOut}>
          <LogOut aria-hidden="true" />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </Button>
      </div>

      {signOutFailed && (
        <RetryAlert
          message="You are still signed in. The server didn’t confirm the sign-out."
          action="Try again"
          onRetry={onSignOut}
        />
      )}
    </section>
  );
}
