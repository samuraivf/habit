import type { Clients } from '@/lib/api-client';
import { collectPages } from '@/lib/pagination';
import { protoDate } from '@/utils/calendar';

import type { Board, BoardColor, BoardInput, BoardView, Target, WeekStart } from '../types';
import { toThousandths } from '../utils/amount';
import { toColorMessage } from '../utils/colors';
import { toPeriodMessage } from '../utils/periods';
import { historyStart } from '../utils/progress';
import { unitsOf } from '../utils/units';
import { toBoard } from './mappers';

type BoardClients = Pick<Clients, 'boards' | 'entries'>;

export async function listBoards(
  clients: BoardClients,
  view: BoardView,
  today: string,
  weekStart: WeekStart,
  signal: AbortSignal,
): Promise<Board[]> {
  const dates = { start: protoDate(historyStart(today, weekStart)), end: protoDate(today) };

  const boards = await collectPages(async (pageToken) => {
    const response = await clients.boards.listBoards(
      { page: { pageToken }, archived: view === 'archived' },
      { signal },
    );

    return { items: response.boards, nextToken: response.page?.nextPageToken ?? '' };
  });

  return Promise.all(
    boards.map(async (board) =>
      toBoard(
        board,
        await clients.entries.summarizeEntries({ boardId: board.id, dates }, { signal }),
      ),
    ),
  );
}

export async function createBoard(
  clients: BoardClients,
  input: BoardInput,
  requestId: string,
): Promise<void> {
  await clients.boards.createBoard({
    requestId,
    name: input.name,
    ...unitsOf(input.unit),
    clickAmount: toThousandths(input.clickAmount),
    color: toColorMessage(input.color),
  });
}

export type BoardChanges = {
  name?: string;
  clickAmount?: string;
  color?: BoardColor;
};

export async function changeBoard(
  clients: BoardClients,
  board: Board,
  changes: BoardChanges,
): Promise<bigint> {
  const response = await clients.boards.updateBoard({
    id: board.id,
    version: board.version,
    name: changes.name,
    clickAmount: changes.clickAmount === undefined ? undefined : toThousandths(changes.clickAmount),
    color: changes.color === undefined ? undefined : toColorMessage(changes.color),
  });

  return savedVersion(board, response.board);
}

export async function archiveBoard(clients: BoardClients, board: Board): Promise<void> {
  await clients.boards.archiveBoard({ id: board.id, version: board.version });
}

export async function restoreBoard(clients: BoardClients, board: Board): Promise<void> {
  await clients.boards.restoreBoard({ id: board.id, version: board.version });
}

export async function setBoardTarget(
  clients: BoardClients,
  board: Board,
  target: Target | null,
  applyToCurrentPeriod: boolean,
): Promise<bigint> {
  const response = await clients.boards.setBoardTarget({
    id: board.id,
    version: board.version,
    applyToCurrentPeriod,
    target: target ? toTargetMessage(target) : undefined,
  });

  return savedVersion(board, response.board);
}

function savedVersion(board: Board, saved: { version: bigint } | undefined): bigint {
  if (saved === undefined) {
    throw new Error(`The server returned no board for ${board.id}.`);
  }

  return saved.version;
}

function toTargetMessage(target: Target) {
  return { period: toPeriodMessage(target.period), amount: toThousandths(target.amount) };
}
