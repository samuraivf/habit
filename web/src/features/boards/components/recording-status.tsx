import { CircleAlert, CircleCheck, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { shortDate } from '@/utils/calendar';

import { recordingFailureMessage, recordingFailureTitle } from '../errors';
import type { RecordingAttempt, RecordingState } from '../types';
import { clickAmountLabel } from '../utils/labels';

type RecordingStatusProps = {
  state: RecordingState;
  today: string;
  onRetry: () => void;
  onReload: () => void;
  onDismiss: () => void;
};

const toastClasses =
  'bg-card shadow-e2 animate-in fade-in-0 slide-in-from-bottom-2 fixed inset-x-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex items-start gap-3 rounded-lg border py-3 pr-3 pl-3.5 ty-sm duration-200 md:inset-x-auto md:right-6 md:bottom-6 md:w-[380px]';

export function RecordingStatus({
  state,
  today,
  onRetry,
  onReload,
  onDismiss,
}: RecordingStatusProps) {
  if (state.status === 'recorded') {
    return (
      <div className={toastClasses}>
        <CircleCheck className="text-ok mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <output className="min-w-0 flex-1">{recordedMessage(state.attempt, today)}</output>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Dismiss"
          className="-my-1"
          onClick={onDismiss}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    );
  }

  if (state.status !== 'failed') {
    return null;
  }

  const { attempt, failure } = state;
  const context = {
    amount: clickAmountLabel(attempt.board),
    board: attempt.board.name,
    day: attempt.date === today ? 'today' : shortDate(attempt.date, today),
  };

  return (
    <div role="alert" className={toastClasses}>
      <CircleAlert className="text-danger mt-0.5 size-4 shrink-0" aria-hidden="true" />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="font-semibold">{recordingFailureTitle(failure)}</b>
        <p className="text-foreground-2">{recordingFailureMessage(failure, context)}</p>
      </div>

      {failure.kind === 'unconfirmed' && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}

      {failure.kind === 'board-unavailable' && (
        <Button size="sm" variant="secondary" onClick={onReload}>
          Refresh
        </Button>
      )}

      {failure.kind !== 'board-unavailable' && (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Dismiss"
          className="-my-1"
          onClick={onDismiss}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}

function recordedMessage(attempt: RecordingAttempt, today: string): string {
  const what = `${clickAmountLabel(attempt.board)} on ${attempt.board.name}`;

  return attempt.date === today
    ? `Recorded ${what}.`
    : `Recorded ${what} for ${shortDate(attempt.date, today)}.`;
}
