import { ExternalLink, TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { browserTimeZone, loginURL } from '../utils/login-url';

export function SessionNotice({ expired, onCheck }: { expired: boolean; onCheck: () => void }) {
  return (
    <section
      role="alert"
      className="border-warn-border bg-warn-bg ty-sm md:ty-sm flex flex-wrap items-center gap-x-2.5 gap-y-2 border-b px-4 py-2.5 md:px-6 lg:px-8"
    >
      <TriangleAlert className="text-warn size-4 shrink-0" aria-hidden="true" />

      <p className="min-w-0 flex-1">
        {expired ? (
          <>
            <b className="font-semibold">Session expired.</b> Your unsaved changes are still here.
            Sign in again in a new tab, then check your session.
          </>
        ) : (
          <>
            <b className="font-semibold">Session not checked.</b> The server didn’t answer. Your
            changes are still here.
          </>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {expired && (
          <Button asChild size="sm" variant="secondary">
            <a href={loginURL(browserTimeZone())} target="_blank" rel="noopener noreferrer">
              Sign in again
              <ExternalLink aria-hidden="true" />
            </a>
          </Button>
        )}

        <Button size="sm" variant="secondary" onClick={onCheck}>
          Check session
        </Button>
      </div>
    </section>
  );
}
