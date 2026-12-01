import type { Clients } from '@/lib/api-client';
import { collectPages } from '@/lib/pagination';
import { protoDate } from '@/utils/calendar';

import type { Entry, EntryInput, Period, PeriodSummary, RecordingAttempt } from '../types';
import { toThousandths } from '../utils/amount';
import { toPeriodMessage } from '../utils/periods';
import { toEntry, toPeriodSummary } from './mappers';

type EntryClients = Pick<Clients, 'entries'>;

export async function listDayEntries(
  clients: EntryClients,
  boardId: string,
  date: string,
  signal: AbortSignal,
): Promise<Entry[]> {
  const day = protoDate(date);

  const entries = await collectPages(async (pageToken) => {
    const response = await clients.entries.listEntries(
      { boardId, dates: { start: day, end: day }, page: { pageToken } },
      { signal },
    );

    return { items: response.entries, nextToken: response.page?.nextPageToken ?? '' };
  });

  return entries.map((entry) => toEntry(entry));
}

export async function summarizePeriod(
  clients: EntryClients,
  boardId: string,
  period: Period,
  date: string,
  signal: AbortSignal,
): Promise<PeriodSummary> {
  const response = await clients.entries.summarizePeriod(
    { boardId, period: toPeriodMessage(period), date: protoDate(date) },
    { signal },
  );

  return toPeriodSummary(period, response);
}

export async function createEntry(clients: EntryClients, attempt: RecordingAttempt): Promise<void> {
  await clients.entries.createEntry({
    requestId: attempt.requestId,
    boardId: attempt.board.id,
    amount: toThousandths(attempt.board.clickAmount),
    date: protoDate(attempt.date),
  });
}

export async function updateEntry(
  clients: EntryClients,
  boardId: string,
  entry: Entry,
  input: EntryInput,
): Promise<Entry> {
  const { entry: saved } = await clients.entries.updateEntry({
    id: entry.id,
    boardId,
    version: entry.version,
    amount: toThousandths(input.amount),
  });

  if (!saved) {
    throw new Error('The saved entry was not returned.');
  }

  return toEntry(saved);
}

export async function removeEntry(
  clients: EntryClients,
  boardId: string,
  entry: Entry,
): Promise<void> {
  await clients.entries.deleteEntry({ id: entry.id, boardId, version: entry.version });
}
