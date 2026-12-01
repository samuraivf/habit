import { Plus } from 'lucide-react';
import { Activity } from 'react';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { useBoardForm } from '../hooks/use-board-form';
import { useBoards } from '../hooks/use-boards';
import { useDaySelection } from '../hooks/use-day-selection';
import { useRecording } from '../hooks/use-recording';
import type { BoardView, WorkspaceCalendar } from '../types';
import { archivedBoardsNote } from '../utils/labels';
import { isRecordingBlocked, savingAmount } from '../utils/recording';
import { ArchivedBoardCard } from './archived-board-card';
import { BoardCard } from './board-card';
import { BoardForm } from './board-form';
import { ActivitiesEmpty, ArchiveEmpty, BoardsFailed, BoardsLoading } from './board-list-states';
import { DayDetails } from './day-details';
import { RecordingStatus } from './recording-status';

type BoardsWorkspaceProps = {
  view: BoardView;
  calendar: WorkspaceCalendar;
  sessionExpired: boolean;
  notice: ReactNode;
};

export function BoardsWorkspace({ view, calendar, sessionExpired, notice }: BoardsWorkspaceProps) {
  const { today } = calendar;
  const boards = useBoards(view, today, calendar.weekStart);
  const recording = useRecording(boards.refetch);
  const day = useDaySelection(boards.data);
  const { selection } = day;
  const shown = boards.data;
  const boardForm = useBoardForm(shown?.map((board) => board.color) ?? []);
  const empty = shown?.length === 0;

  return (
    <div className="flex flex-col gap-4">
      {view === 'active' && (
        <>
          {!empty && (
            <div className="flex justify-end">
              <Button aria-label="New activity board" onClick={boardForm.start}>
                <Plus aria-hidden="true" />
                <span className="max-sm:hidden">New activity board</span>
                <span className="sm:hidden">New</span>
              </Button>
            </div>
          )}

          <BoardForm board={boardForm} sessionExpired={sessionExpired} notice={notice} />
        </>
      )}

      {view === 'archived' && <p className="ty-sm text-muted-foreground">{archivedBoardsNote}</p>}

      {boards.isPending && <BoardsLoading view={view} />}

      {boards.isError && shown === undefined && (
        <BoardsFailed onRetry={() => void boards.refetch()} />
      )}

      {empty &&
        (view === 'active' ? <ActivitiesEmpty onCreate={boardForm.start} /> : <ArchiveEmpty />)}

      {view === 'active' && (
        <RecordingStatus
          state={recording.state}
          today={today}
          onRetry={recording.retry}
          onReload={() => void recording.reloadBoards()}
          onDismiss={recording.dismiss}
        />
      )}

      {shown !== undefined && shown.length > 0 && (
        <section
          aria-label={view === 'active' ? 'Activity boards' : 'Archived boards'}
          className="flex flex-col gap-4"
        >
          {shown.map((board) =>
            view === 'active' ? (
              <BoardCard
                key={board.id}
                board={board}
                calendar={calendar}
                selectedDate={day.selectedDate(board.id)}
                saving={savingAmount(recording.outcomes, board.id, today)}
                blocked={isRecordingBlocked(recording.outcomes, board.id)}
                sessionExpired={sessionExpired}
                onRecord={() => {
                  recording.record(board, today);
                }}
                onSelectDay={(date) => {
                  day.select(board, date);
                }}
              />
            ) : (
              <ArchivedBoardCard
                key={board.id}
                board={board}
                calendar={calendar}
                selectedDate={day.selectedDate(board.id)}
                onSelectDay={(date) => {
                  day.select(board, date);
                }}
              />
            ),
          )}
        </section>
      )}

      {selection && (
        <Activity mode={sessionExpired ? 'hidden' : 'visible'}>
          <DayDetails
            key={`${selection.board.id}:${selection.date}`}
            selection={selection}
            calendar={calendar}
            entries={day.entries}
            saving={savingAmount(recording.outcomes, selection.board.id, selection.date)}
            blocked={isRecordingBlocked(recording.outcomes, selection.board.id)}
            onRecord={() => {
              recording.record(selection.board, selection.date);
            }}
            onClose={day.close}
          />
        </Activity>
      )}
    </div>
  );
}
