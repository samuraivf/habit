import { create } from '@bufbuild/protobuf';
import { timestampNow } from '@bufbuild/protobuf/wkt';
import { Code, ConnectError, createRouterTransport } from '@connectrpc/connect';
import type { HandlerContext } from '@connectrpc/connect';

import { DateSchema } from '@/gen/google/type/date_pb';
import type { Date as CalendarDate } from '@/gen/google/type/date_pb';
import { DayOfWeek } from '@/gen/google/type/dayofweek_pb';
import {
  BoardColor,
  BoardSchema,
  BoardService,
  ScheduledTargetSchema,
} from '@/gen/habit/v1/board_pb';
import type { Board } from '@/gen/habit/v1/board_pb';
import { EntrySchema, EntryService } from '@/gen/habit/v1/entry_pb';
import type { Entry } from '@/gen/habit/v1/entry_pb';
import { SessionService } from '@/gen/habit/v1/session_pb';
import { Period } from '@/gen/habit/v1/target_pb';
import type { Target } from '@/gen/habit/v1/target_pb';
import type { TransportFactory } from '@/lib/api-client';

export type Method =
  | 'getSession'
  | 'listBoards'
  | 'createBoard'
  | 'updateBoard'
  | 'archiveBoard'
  | 'restoreBoard'
  | 'setBoardTarget'
  | 'updateWorkspace'
  | 'summarizePeriod'
  | 'listEntries'
  | 'createEntry'
  | 'updateEntry'
  | 'deleteEntry'
  | 'summarizeEntries';

export type FakeBackend = ReturnType<typeof createFakeBackend>;

type Workspace = { id: string; timeZone: string; weekStart: DayOfWeek };

type Fault = {
  code: Code;
  afterWrite: boolean;
};

type BoardSeed = {
  name?: string;
  unit?: string;
  unitSingular?: string;
  clickAmount?: bigint;
  color?: BoardColor;
  target?: Target;
  archived?: boolean;
};

const pageSize = 2;

export const timeZone = 'UTC';

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function protoDate(value: string): CalendarDate {
  return create(DateSchema, {
    year: Number(value.slice(0, 4)),
    month: Number(value.slice(5, 7)),
    day: Number(value.slice(8, 10)),
  });
}

function isoDate(value: CalendarDate | undefined): string {
  if (!value) {
    throw new Error('A request arrived without a date.');
  }

  return `${String(value.year).padStart(4, '0')}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`;
}

function addCalendarDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00Z`);

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

type DateRange = { start: string; end: string };

function periodRange(period: Period, date: string): DateRange {
  switch (period) {
    case Period.DAY: {
      return { start: date, end: date };
    }
    case Period.WEEK: {
      const start = addCalendarDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

      return { start, end: addCalendarDays(start, 6) };
    }
    case Period.MONTH: {
      const start = `${date.slice(0, 7)}-01`;
      const next = new Date(`${start}T00:00:00Z`);

      next.setUTCMonth(next.getUTCMonth() + 1);

      return { start, end: addCalendarDays(next.toISOString().slice(0, 10), -1) };
    }
    case Period.YEAR: {
      return { start: `${date.slice(0, 4)}-01-01`, end: `${date.slice(0, 4)}-12-31` };
    }
    case Period.UNSPECIFIED: {
      throw new ConnectError('period is required', Code.InvalidArgument);
    }
    default: {
      throw new ConnectError(`period ${String(period)} is not supported`, Code.InvalidArgument);
    }
  }
}

function page<T>(items: readonly T[], token: string) {
  const start = token ? Number(token) : 0;
  const end = start + pageSize;

  return {
    items: items.slice(start, end),
    page: { nextPageToken: end <= items.length ? String(end) : '' },
  };
}

export function createFakeBackend() {
  let csrfToken = crypto.randomUUID();
  const boards = new Map<string, Board>();
  const entries = new Map<string, Entry>();
  const requests = new Map<string, string>();
  const faults = new Map<Method, Fault>();
  const holds = new Map<Method, Promise<void>>();
  const delays = new Map<Method, number>();
  const calls: Method[] = [];
  let signedIn = true;
  let workspace: Workspace = {
    id: 'workspace',
    timeZone,
    weekStart: DayOfWeek.MONDAY,
  };

  async function enter(
    method: Method,
    context: HandlerContext,
    mutation: boolean,
  ): Promise<Fault | null> {
    calls.push(method);
    await holds.get(method);

    const delay = delays.get(method);

    if (delay !== undefined) {
      const elapsed = Promise.withResolvers<null>();

      setTimeout(() => {
        elapsed.resolve(null);
      }, delay);
      await elapsed.promise;
    }

    if (!signedIn) {
      throw new ConnectError('sign in', Code.Unauthenticated);
    }

    if (mutation && context.requestHeader.get('X-CSRF-Token') !== csrfToken) {
      throw new ConnectError('forged request', Code.PermissionDenied);
    }

    const fault = faults.get(method) ?? null;

    faults.delete(method);

    if (fault && !fault.afterWrite) {
      throw new ConnectError(`${method} failed`, fault.code);
    }

    return fault;
  }

  function leave(fault: Fault | null) {
    if (fault) {
      throw new ConnectError('response lost', fault.code);
    }
  }

  function stored(id: string, version?: bigint): Board {
    const found = boards.get(id);

    if (!found) {
      throw new ConnectError('board not found', Code.NotFound);
    }

    if (version !== undefined && found.version !== version) {
      throw new ConnectError('board changed', Code.Aborted);
    }

    return found;
  }

  function board(id: string, version?: bigint): Board {
    if (stored(id).archived) {
      throw new ConnectError('restore the board to change it', Code.FailedPrecondition);
    }

    return stored(id, version);
  }

  function total(boardId: string, start: string, end: string, target: Target | undefined) {
    const recorded = between(boardId, protoDate(start), protoDate(end));

    return {
      dates: { start: protoDate(start), end: protoDate(end) },
      total: recorded.reduce((sum, candidate) => sum + candidate.amount, 0n),
      entryCount: recorded.length,
      target,
    };
  }

  function entry(id: string, boardId: string, version: bigint): Entry {
    const found = entries.get(id);

    if (!found || found.boardId !== boardId) {
      throw new ConnectError('entry not found', Code.NotFound);
    }

    if (found.version !== version) {
      throw new ConnectError('entry changed', Code.Aborted);
    }

    return found;
  }

  function between(
    boardId: string,
    start: CalendarDate | undefined,
    end: CalendarDate | undefined,
  ) {
    const from = isoDate(start);
    const to = isoDate(end);

    return [...entries.values()].filter((candidate) => {
      const date = isoDate(candidate.date);

      return candidate.boardId === boardId && date >= from && date <= to;
    });
  }

  function addBoard(seed: BoardSeed = {}): Board {
    const created = create(BoardSchema, {
      id: crypto.randomUUID(),
      name: seed.name ?? 'Study',
      unit: seed.unit ?? 'hours',
      unitSingular: seed.unitSingular ?? 'hour',
      clickAmount: seed.clickAmount ?? 1000n,
      color: seed.color ?? BoardColor.TEAL,
      version: 1n,
      archived: seed.archived ?? false,
      target: seed.target,
    });

    boards.set(created.id, created);

    return created;
  }

  function addEntry(boardId: string, date: string, amount: bigint): Entry {
    const created = create(EntrySchema, {
      id: crypto.randomUUID(),
      boardId,
      amount,
      date: protoDate(date),
      createTime: timestampNow(),
      version: 1n,
    });

    entries.set(created.id, created);

    return created;
  }

  const transport: TransportFactory = (interceptors) =>
    createRouterTransport(
      ({ service }) => {
        service(SessionService, {
          getSession: async (_, context) => {
            leave(await enter('getSession', context, false));

            return {
              session: { displayName: 'Alice', csrfToken, workspace },
            };
          },
          updateWorkspace: async (request, context) => {
            const fault = await enter('updateWorkspace', context, true);

            workspace = {
              ...workspace,
              timeZone: request.timeZone ?? workspace.timeZone,
              weekStart: request.weekStart ?? workspace.weekStart,
            };
            leave(fault);

            return { workspace };
          },
        });

        service(BoardService, {
          getBoard: () => {
            throw new ConnectError('not used', Code.Unimplemented);
          },
          archiveBoard: async (request, context) => {
            const fault = await enter('archiveBoard', context, true);
            const found = board(request.id, request.version);

            found.archived = true;
            found.version += 1n;
            leave(fault);

            return { board: found };
          },
          restoreBoard: async (request, context) => {
            const fault = await enter('restoreBoard', context, true);
            const found = stored(request.id, request.version);

            if (!found.archived) {
              throw new ConnectError('the board is not archived', Code.FailedPrecondition);
            }

            found.archived = false;
            found.version += 1n;
            leave(fault);

            return { board: found };
          },
          setBoardTarget: async (request, context) => {
            const fault = await enter('setBoardTarget', context, true);
            const found = board(request.id, request.version);

            const period = request.target?.period ?? found.target?.period;

            if (request.applyToCurrentPeriod || period === undefined) {
              found.target = request.target;
              found.scheduledTarget = undefined;
            } else {
              found.scheduledTarget = create(ScheduledTargetSchema, {
                start: protoDate(addCalendarDays(periodRange(period, today()).end, 1)),
                target: request.target,
              });
            }

            found.version += 1n;
            leave(fault);

            return { board: found };
          },
          listBoards: async (request, context) => {
            const fault = await enter('listBoards', context, false);
            const listed = page(
              [...boards.values()].filter((candidate) => candidate.archived === request.archived),
              request.page?.pageToken ?? '',
            );

            leave(fault);

            return { boards: listed.items, page: listed.page };
          },
          createBoard: async (request, context) => {
            const fault = await enter('createBoard', context, true);
            const existing = requests.get(request.requestId);
            const created =
              existing === undefined
                ? addBoard({
                    name: request.name,
                    unit: request.unit,
                    unitSingular: request.unitSingular,
                    clickAmount: request.clickAmount,
                    color: request.color,
                  })
                : board(existing);

            requests.set(request.requestId, created.id);
            leave(fault);

            return { board: created };
          },
          updateBoard: async (request, context) => {
            const fault = await enter('updateBoard', context, true);
            const found = board(request.id, request.version);

            found.name = request.name ?? found.name;
            found.clickAmount = request.clickAmount ?? found.clickAmount;
            found.color = request.color ?? found.color;
            found.version += 1n;
            leave(fault);

            return { board: found };
          },
        });

        service(EntryService, {
          listEntries: async (request, context) => {
            const fault = await enter('listEntries', context, false);

            stored(request.boardId);

            const listed = page(
              between(request.boardId, request.dates?.start, request.dates?.end),
              request.page?.pageToken ?? '',
            );

            leave(fault);

            return { entries: listed.items, page: listed.page };
          },
          createEntry: async (request, context) => {
            const fault = await enter('createEntry', context, true);
            const existing = requests.get(request.requestId);

            if (existing !== undefined) {
              const recorded = entries.get(existing);

              if (!recorded) {
                throw new ConnectError('entry removed', Code.NotFound);
              }

              leave(fault);

              return { entry: recorded };
            }

            const found = board(request.boardId);

            if (isoDate(request.date) > today()) {
              throw new ConnectError('future day', Code.InvalidArgument);
            }

            const recorded = addEntry(found.id, isoDate(request.date), request.amount);

            requests.set(request.requestId, recorded.id);
            leave(fault);

            return { entry: recorded };
          },
          updateEntry: async (request, context) => {
            const fault = await enter('updateEntry', context, true);

            board(request.boardId);

            const found = entry(request.id, request.boardId, request.version);

            found.amount = request.amount ?? found.amount;
            found.version += 1n;
            leave(fault);

            return { entry: found };
          },
          deleteEntry: async (request, context) => {
            const fault = await enter('deleteEntry', context, true);

            board(request.boardId);
            entries.delete(entry(request.id, request.boardId, request.version).id);
            leave(fault);

            return {};
          },
          summarizeEntries: async (request, context) => {
            const fault = await enter('summarizeEntries', context, false);

            stored(request.boardId);

            if (isoDate(request.dates?.end) > addCalendarDays(isoDate(request.dates?.start), 370)) {
              throw new ConnectError('dates: must contain at most 371 days', Code.InvalidArgument);
            }

            const recorded = between(request.boardId, request.dates?.start, request.dates?.end);
            const days = new Map<string, { amount: bigint; entryCount: number }>();

            for (const candidate of recorded) {
              const date = isoDate(candidate.date);
              const day = days.get(date) ?? { amount: 0n, entryCount: 0 };

              days.set(date, {
                amount: day.amount + candidate.amount,
                entryCount: day.entryCount + 1,
              });
            }

            leave(fault);

            return {
              days: [...days].map(([date, day]) => ({
                date: protoDate(date),
                amount: day.amount,
                entryCount: day.entryCount,
              })),
              total: recorded.reduce((sum, candidate) => sum + candidate.amount, 0n),
              entryCount: recorded.length,
            };
          },
          summarizePeriod: async (request, context) => {
            const fault = await enter('summarizePeriod', context, false);
            const found = stored(request.boardId);
            const current = periodRange(request.period, isoDate(request.date));
            const previous = periodRange(request.period, addCalendarDays(current.start, -1));
            const target = found.target?.period === request.period ? found.target : undefined;

            leave(fault);

            return {
              current: total(found.id, current.start, current.end, target),
              previous: total(found.id, previous.start, previous.end, target),
            };
          },
        });
      },
      { transport: { interceptors } },
    );

  return {
    transport,
    calls,
    addBoard,
    addEntry,
    entriesOf: (boardId: string) =>
      [...entries.values()].filter((candidate) => candidate.boardId === boardId),
    onlyEntryOf: (boardId: string) => {
      const [found, ...others] = [...entries.values()].filter(
        (candidate) => candidate.boardId === boardId,
      );

      if (found === undefined || others.length > 0) {
        throw new Error(`Board ${boardId} does not have exactly one entry.`);
      }

      return found;
    },
    boardOf: (id: string) => boards.get(id),
    boardCount: () => boards.size,
    workspace: () => workspace,
    changeWorkspaceElsewhere: (weekStart: DayOfWeek) => {
      workspace = { ...workspace, weekStart };
    },
    signOut: () => {
      signedIn = false;
    },
    signIn: () => {
      signedIn = true;
      csrfToken = crypto.randomUUID();
    },
    fail: (method: Method, code: Code, afterWrite = false) => {
      faults.set(method, { code, afterWrite });
    },
    delay: (method: Method, milliseconds: number) => {
      delays.set(method, milliseconds);
    },
    faultPending: (method: Method) => faults.has(method),
    hold: (method: Method) => {
      // oxlint-disable-next-line typescript/no-invalid-void-type -- a hold resolves with no value, and oxlint misses that this is a generic argument
      const { promise, resolve } = Promise.withResolvers<void>();

      holds.set(method, promise);

      return () => {
        if (holds.get(method) === promise) {
          holds.delete(method);
        }

        resolve();
      };
    },
    changeEntry: (id: string, change: { amount: bigint }) => {
      const found = entries.get(id);

      if (!found) {
        throw new Error(`Entry ${id} does not exist.`);
      }

      found.amount = change.amount;
      found.version += 1n;
    },
    removeEntry: (id: string) => {
      entries.delete(id);
    },
    archiveElsewhere: (id: string) => {
      const found = boards.get(id);

      if (!found) {
        throw new Error(`Board ${id} does not exist.`);
      }

      found.archived = true;
      found.version += 1n;
    },
  };
}
