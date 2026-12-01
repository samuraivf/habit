import { CloudOff, RotateCw } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function SessionUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div role="alert" className="flex max-w-[360px] flex-col items-center gap-4 text-center">
        <CloudOff className="text-muted-foreground size-6" aria-hidden="true" />
        <h1 className="ty-h3">Couldn’t open your workspace</h1>
        <p className="ty-sm text-foreground-2">
          The server didn’t answer. Nothing is lost, and your data is safe on the server.
        </p>
        <Button onClick={onRetry}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    </main>
  );
}
