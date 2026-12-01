import { ArchiveRestore, Lock } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { useBoardArchive } from '../hooks/use-board-archive';
import type { Board, WorkspaceCalendar } from '../types';
import { activeDaysLabel, amountLabel } from '../utils/labels';
import { YearGrid } from './year-grid';

type ArchivedBoardCardProps = {
  board: Board;
  calendar: WorkspaceCalendar;
  selectedDate: string | null;
  onSelectDay: (date: string) => void;
};

export function ArchivedBoardCard({
  board,
  calendar,
  selectedDate,
  onSelectDay,
}: ArchivedBoardCardProps) {
  const archive = useBoardArchive(board);
  const activeDays = board.days.filter((recorded) => recorded.entryCount > 0).length;

  return (
    <article
      aria-label={board.name}
      data-board-color={board.color}
      className="border-border-strong flex min-w-0 flex-col gap-4 rounded-xl border border-dashed bg-[color-mix(in_srgb,var(--card)_70%,var(--background))] p-4 lg:px-6 lg:py-5"
    >
      <header className="flex flex-wrap items-start gap-x-2.5 gap-y-3">
        <span
          className="bg-board mt-[5px] size-3.5 flex-none rounded-full opacity-70"
          aria-hidden="true"
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-foreground-2 ty-h3 min-w-0 wrap-anywhere">{board.name}</h2>
          <span className="text-muted-foreground ty-sm">{board.unit}</span>
        </div>
        <Badge variant="quiet" className="mt-1.5">
          <Lock aria-hidden="true" />
          Read-only
        </Badge>
        <Button
          variant="secondary"
          className="max-sm:w-full"
          aria-label={`Restore ${board.name}`}
          aria-busy={archive.pending}
          onClick={archive.toggle}
        >
          <ArchiveRestore aria-hidden="true" />
          {archive.pending ? 'Restoring…' : 'Restore'}
        </Button>
      </header>

      {archive.failure !== null && (
        <p
          role="alert"
          className="border-danger-border bg-danger-bg text-danger ty-sm rounded-md border px-3.5 py-3"
        >
          {archive.failure}
        </p>
      )}

      <p className="ty-sm">
        <span className="font-semibold">{amountLabel(board.totalLabel, board)}</span>{' '}
        <span className="text-muted-foreground">
          in the past year · {activeDaysLabel(activeDays)}
        </span>
      </p>

      <YearGrid
        name={board.name}
        calendar={calendar}
        units={board}
        days={board.days}
        selected={selectedDate}
        readOnly
        onSelect={onSelectDay}
      />
    </article>
  );
}
