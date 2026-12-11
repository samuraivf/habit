import { useId, useState } from 'react';

import { useBoardArchive } from '../hooks/use-board-archive';
import type { Board, WorkspaceCalendar } from '../types';
import {
  activeDaysLabel,
  amountLabel,
  groupedAmount,
  recordActionLabel,
  unitFor,
} from '../utils/labels';
import { recordedDay } from '../utils/progress';
import { canAdd, dayLimitNote, unitLimits } from '../utils/units';
import { BoardActions } from './board-actions';
import type { BoardDialog } from './board-actions';
import { ClickAmountDialog } from './click-amount-dialog';
import { ColorDialog } from './color-dialog';
import { PeriodSummary } from './period-summary';
import { RecordButton } from './record-button';
import { RenameDialog } from './rename-dialog';
import { TargetDialog } from './target-dialog';
import { TargetProgress } from './target-progress';
import { YearGrid } from './year-grid';

type BoardCardProps = {
  board: Board;
  calendar: WorkspaceCalendar;
  selectedDate: string | null;
  saving: string;
  blocked: boolean;
  sessionExpired: boolean;
  onRecord: () => void;
  onSelectDay: (date: string) => void;
};

export function BoardCard({
  board,
  calendar,
  selectedDate,
  saving,
  blocked,
  sessionExpired,
  onRecord,
  onSelectDay,
}: BoardCardProps) {
  const archive = useBoardArchive(board);
  const [dialog, setDialog] = useState<BoardDialog | null>(null);
  const { today } = calendar;
  const todayTotal = recordedDay(board, today)?.amountLabel ?? '0';
  const limits = unitLimits(board.unit);
  const dayFull = !canAdd(todayTotal, saving, board.clickAmount, limits);
  const dayFullNote = useId();
  const activeDays = board.days.filter((recorded) => recorded.entryCount > 0).length;

  function closeDialog() {
    setDialog(null);
  }

  return (
    <article
      aria-label={board.name}
      data-board-color={board.color}
      className="bg-card shadow-e1 hover:shadow-e2 hover:border-foreground-3/30 grid min-w-0 gap-4 rounded-xl border p-4 transition-[box-shadow,border-color] duration-200 ease-out lg:px-6 lg:py-5 xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-7"
    >
      <div className="flex min-w-0 flex-col gap-4 md:max-xl:grid md:max-xl:grid-cols-2 md:max-xl:gap-x-6">
        <header className="flex items-start gap-2.5 md:max-xl:col-span-2">
          <span className="bg-board mt-[5px] size-3.5 flex-none rounded-full" aria-hidden="true" />
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 className="ty-h3 min-w-0 wrap-anywhere">{board.name}</h2>
            <span className="text-muted-foreground ty-sm">
              {amountLabel(board.clickAmount, board)} per tap
            </span>
          </div>

          <BoardActions board={board} onOpen={setDialog} onArchive={archive.toggle} />
        </header>

        {archive.failure !== null && (
          <p
            role="alert"
            className="border-danger-border bg-danger-bg text-danger ty-sm rounded-md border px-3.5 py-3 md:max-xl:col-span-2"
          >
            {archive.failure}
          </p>
        )}

        <div className="flex rounded-lg border xl:flex-1">
          <div className="flex min-w-0 flex-1 flex-col justify-center px-3.5 py-2.5">
            <span className="ty-label text-muted-foreground">Today</span>
            <span className="text-foreground-2 ty-sm wrap-anywhere">
              <b className="text-foreground ty-stat">{groupedAmount(todayTotal)}</b>{' '}
              {unitFor(todayTotal, board)}
            </span>
            {dayFull && (
              <span id={dayFullNote} className="ty-xs text-muted-foreground">
                {dayLimitNote(limits, board)}
              </span>
            )}
          </div>

          <RecordButton
            label={recordActionLabel(board, today, today)}
            recording={saving !== '0'}
            blocked={blocked}
            full={dayFull}
            {...(dayFull && { describedBy: dayFullNote })}
            onRecord={onRecord}
          />
        </div>

        <PeriodSummary board={board} calendar={calendar} />
      </div>

      <div className="flex min-w-0 flex-col gap-3">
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
          readOnly={false}
          onSelect={onSelectDay}
        />

        <TargetProgress
          board={board}
          calendar={calendar}
          onEditTarget={() => {
            setDialog('target');
          }}
        />
      </div>

      {dialog === 'color' && (
        <ColorDialog board={board} hidden={sessionExpired} onClose={closeDialog} />
      )}

      {dialog === 'target' && (
        <TargetDialog
          board={board}
          calendar={calendar}
          hidden={sessionExpired}
          onClose={closeDialog}
        />
      )}

      {dialog === 'rename' && (
        <RenameDialog board={board} hidden={sessionExpired} onClose={closeDialog} />
      )}

      {dialog === 'click-amount' && (
        <ClickAmountDialog board={board} hidden={sessionExpired} onClose={closeDialog} />
      )}
    </article>
  );
}
