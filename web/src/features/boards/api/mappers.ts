import { timestampDate } from '@bufbuild/protobuf/wkt';

import type { Board as BoardMessage } from '@/gen/habit/v1/board_pb';
import type {
  Entry as EntryMessage,
  PeriodTotal as PeriodTotalMessage,
  SummarizeEntriesResponse,
  SummarizePeriodResponse,
} from '@/gen/habit/v1/entry_pb';
import type { Target as TargetMessage } from '@/gen/habit/v1/target_pb';
import { isoDate } from '@/utils/calendar';

import type {
  Board,
  Entry,
  Period,
  PeriodSummary,
  PeriodTotal,
  Target,
  TargetProgress,
} from '../types';
import { formatThousandths } from '../utils/amount';
import { fromColorMessage } from '../utils/colors';
import { fromPeriodMessage } from '../utils/periods';
import { progressIntensity } from '../utils/progress';

export function toBoard(board: BoardMessage, summary: SummarizeEntriesResponse): Board {
  const busiest = summary.days.reduce((most, day) => (day.amount > most ? day.amount : most), 0n);

  return {
    id: board.id,
    name: board.name,
    unit: board.unit,
    unitSingular: board.unitSingular,
    clickAmount: formatThousandths(board.clickAmount),
    color: fromColorMessage(board.color),
    version: board.version,
    archived: board.archived,
    target: toTarget(board.target),
    scheduledTarget: board.scheduledTarget
      ? {
          target: toTarget(board.scheduledTarget.target),
          start: isoDate(board.scheduledTarget.start),
        }
      : null,
    totalLabel: formatThousandths(summary.total),
    entryCount: summary.entryCount,
    days: summary.days.map((day) => ({
      date: isoDate(day.date),
      amountLabel: formatThousandths(day.amount),
      entryCount: day.entryCount,
      intensity: progressIntensity(day.amount, busiest),
    })),
  };
}

export function toEntry(entry: EntryMessage): Entry {
  return {
    id: entry.id,
    amount: formatThousandths(entry.amount),
    date: isoDate(entry.date),
    recordedAt: entry.createTime ? timestampDate(entry.createTime) : null,
    version: entry.version,
  };
}

export function toPeriodSummary(period: Period, response: SummarizePeriodResponse): PeriodSummary {
  return {
    period,
    current: toPeriodTotal(response.current),
    previous: toPeriodTotal(response.previous),
  };
}

function toTarget(target: TargetMessage | undefined): Target | null {
  const period = target ? fromPeriodMessage(target.period) : null;

  if (!target || !period) {
    return null;
  }

  return { period, amount: formatThousandths(target.amount) };
}

function toPeriodTotal(total: PeriodTotalMessage | undefined): PeriodTotal {
  if (!total) {
    throw new Error('The server returned a summary without a period.');
  }

  return {
    start: isoDate(total.dates?.start),
    end: isoDate(total.dates?.end),
    totalLabel: formatThousandths(total.total),
    entryCount: total.entryCount,
    progress: toProgress(total.total, total.target),
  };
}

function toProgress(total: bigint, message: TargetMessage | undefined): TargetProgress | null {
  const target = toTarget(message);

  if (!message || !target || message.amount <= 0n) {
    return null;
  }

  return {
    target,
    percent: Number((total * 100n) / message.amount),
    met: total >= message.amount,
  };
}
