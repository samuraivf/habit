import { CircleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

type RetryAlertProps = {
  message: string;
  action: string;
  onRetry: () => void;
};

export function RetryAlert({ message, action, onRetry }: RetryAlertProps) {
  return (
    <div
      role="alert"
      className="border-danger-border bg-danger-bg ty-sm flex flex-wrap items-start gap-3 rounded-md border px-3.5 py-3"
    >
      <CircleAlert className="text-danger mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="min-w-32 flex-1">{message}</p>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        {action}
      </Button>
    </div>
  );
}
