import type { UseQueryResult } from '@tanstack/react-query';
import { useId } from 'react';

import { RetryAlert } from '@/components/retry-alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { displayDate } from '@/utils/calendar';

import { useDayEntries } from '../hooks/use-day-entries';
import type { DaySelection, Entry, WorkspaceCalendar } from '../types';
import {
  dayEntriesLabel,
  groupedAmount,
  recordActionLabel,
  recordButtonText,
  unitFor,
} from '../utils/labels';
import { recordedDay } from '../utils/progress';
import { canAdd, dayLimitNote, unitLimits } from '../utils/units';
import { EntryRow } from './entry-row';
import { RecordButton } from './record-button';

type DayDetailsProps = {
  selection: DaySelection;
  calendar: WorkspaceCalendar;
  entries: UseQueryResult<Entry[]>;
  saving: string;
  blocked: boolean;
  onRecord: () => void;
  onClose: () => void;
};

export function DayDetails({
  selection,
  calendar,
  entries,
  saving,
  blocked,
  onRecord,
  onClose,
}: DayDetailsProps) {
  const { board, date } = selection;
  const { today } = calendar;
  const recorded = recordedDay(board, date) ?? { amountLabel: '0', entryCount: 0 };
  const amount = recorded.amountLabel;
  const day = useDayEntries(board.id, entries.data ?? [], entries.isSuccess);
  const limits = unitLimits(board.unit);
  const dayFull = !canAdd(amount, saving, board.clickAmount, limits);
  const dayFullNote = useId();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent data-board-color={board.color}>
        <DialogHeader>
          <span className="ty-sm text-muted-foreground flex min-w-0 items-center gap-2">
            <span className="bg-board size-2.5 flex-none rounded-full" aria-hidden="true" />
            <span className="min-w-0 wrap-anywhere">{board.name}</span>
          </span>
          <DialogTitle>{displayDate(date, today)}</DialogTitle>
          <DialogDescription className="text-foreground-2 ty-sm">
            <b className="text-foreground ty-stat">{groupedAmount(amount)}</b>{' '}
            {unitFor(amount, board)} · {dayEntriesLabel(recorded.entryCount, date === today)}
          </DialogDescription>
        </DialogHeader>

        {entries.isPending && (
          <div
            aria-busy="true"
            aria-label="Loading entries"
            className="reveal-when-slow flex flex-col gap-2"
          >
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}

        {entries.isError && (
          <RetryAlert
            message="Entries could not be loaded."
            action="Try again"
            onRetry={() => void entries.refetch()}
          />
        )}

        {entries.isSuccess && day.entries.length === 0 && (
          <p className="text-muted-foreground ty-sm">
            {board.archived
              ? 'Nothing was recorded on this day.'
              : 'Nothing recorded on this day yet.'}
          </p>
        )}

        {day.entries.length > 0 && (
          <ul aria-label="Entries" className="bg-card divide-y overflow-hidden rounded-lg border">
            {day.entries.map(({ entry, unavailable }) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                units={board}
                dayTotal={amount}
                timeZone={calendar.timeZone}
                readOnly={board.archived}
                unavailable={unavailable}
                editing={day.editing === entry.id}
                onStartEdit={() => {
                  day.edit(entry);
                }}
                onDone={day.stopEditing}
                onEdit={day.keepDraft}
                onDiscard={() => {
                  day.dropDraft(entry.id);
                }}
                onSave={day.save}
                onRemove={day.remove}
              />
            ))}
          </ul>
        )}

        {!board.archived && (
          <div className="flex flex-wrap items-center gap-3">
            <RecordButton
              recording={saving !== '0'}
              blocked={blocked}
              full={dayFull}
              label={recordActionLabel(board, date, today)}
              text={recordButtonText(board)}
              {...(dayFull && { describedBy: dayFullNote })}
              onRecord={onRecord}
            />
            {dayFull && (
              <span id={dayFullNote} className="ty-xs text-muted-foreground">
                {dayLimitNote(limits, board)}
              </span>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
