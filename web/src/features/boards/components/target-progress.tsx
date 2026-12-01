import { CircleCheck, Pencil, Target } from 'lucide-react';
import type { ReactNode } from 'react';

import { RetryAlert } from '@/components/retry-alert';
import { Button } from '@/components/ui/button';
import { shortDate } from '@/utils/calendar';

import { usePeriodSummary } from '../hooks/use-period-summary';
import type { Board, WorkspaceCalendar } from '../types';
import { amountLabel, scheduledTargetNote } from '../utils/labels';
import { targetLabel } from '../utils/periods';

type TargetProgressProps = {
  board: Board;
  calendar: WorkspaceCalendar;
  onEditTarget: () => void;
};

export function TargetProgress({ board, calendar, onEditTarget }: TargetProgressProps) {
  const summary = usePeriodSummary(board.id, board.target?.period ?? null, calendar, false);
  const scheduled = board.scheduledTarget;
  const scheduledNote = scheduled && (
    <p className="text-foreground-2">
      {scheduledTargetNote(scheduled, board, shortDate(scheduled.start, calendar.today))}
    </p>
  );

  const changeButton = !board.archived && (
    <Button
      variant="ghost"
      size="icon-sm"
      className="-mr-2"
      aria-label={`Change target for ${board.name}`}
      title="Change target"
      onClick={onEditTarget}
    >
      <Pencil aria-hidden="true" />
    </Button>
  );

  if (!board.target) {
    const upcoming = (scheduled?.target ?? null) !== null;

    return (
      <TargetSection name={board.name} action={upcoming && changeButton}>
        {upcoming ? scheduledNote : <span className="text-muted-foreground">No target yet</span>}

        {!upcoming && !board.archived && (
          <Button variant="ghost" size="sm" className="-my-1.5 -ml-1" onClick={onEditTarget}>
            Set target
          </Button>
        )}
      </TargetSection>
    );
  }

  const progress = summary.data?.current.progress ?? null;
  const percent = Math.min(progress?.percent ?? 0, 100);
  const met = progress?.met === true;
  const label = targetLabel(board.target, board);
  const reached = met ? `Target met: ${label}` : `${String(percent)}% of ${label}`;
  const valueText = summary.isSuccess ? reached : 'Loading progress';

  return (
    <TargetSection name={board.name} action={changeButton}>
      <span className="font-medium wrap-anywhere">{label}</span>

      {!summary.isError && (
        <progress
          aria-label={`Progress toward ${label}`}
          aria-valuetext={valueText}
          max={100}
          value={percent}
          className="bg-surface-3 [&::-webkit-progress-bar]:bg-surface-3 [&::-webkit-progress-value]:bg-board [&::-moz-progress-bar]:bg-board block h-2 min-w-20 flex-1 appearance-none overflow-hidden rounded-full border-0 [&::-moz-progress-bar]:rounded-full [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-[width] [&::-webkit-progress-value]:duration-500 [&::-webkit-progress-value]:ease-out"
        />
      )}

      {summary.isSuccess && (
        <p className="text-foreground-2 flex items-center gap-x-1.5 max-sm:w-full">
          {met && <CircleCheck className="text-ok size-4 flex-none" aria-hidden="true" />}
          <span>
            {met ? 'Target met · ' : ''}
            {amountLabel(summary.data.current.totalLabel, board)} this {board.target.period}
            {met ? '' : ` · ${String(percent)}%`}
          </span>
        </p>
      )}

      {summary.isError && (
        <div className="w-full">
          <RetryAlert
            message="Progress could not be loaded."
            action="Reload progress"
            onRetry={() => void summary.refetch()}
          />
        </div>
      )}

      {scheduledNote && <div className="w-full">{scheduledNote}</div>}
    </TargetSection>
  );
}

type TargetSectionProps = {
  name: string;
  action: ReactNode;
  children: ReactNode;
};

function TargetSection({ name, action, children }: TargetSectionProps) {
  return (
    <section
      aria-label={`Target for ${name}`}
      className="ty-sm flex items-start gap-3 border-t pt-2.5"
    >
      <Target className="text-muted-foreground mt-2 size-4 flex-none" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 py-1.5">
        {children}
      </div>
      {action}
    </section>
  );
}
