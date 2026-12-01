import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useClients } from '@/lib/api-context';

import { summarizePeriod } from '../api/entries';
import { boardKeys } from '../api/query-keys';
import type { Board, Period, PeriodSummary, WorkspaceCalendar } from '../types';
import type { SummaryPeriod } from '../utils/periods';

export function usePeriodChoice(board: Board) {
  const [chosen, setChosen] = useState<SummaryPeriod | null>(null);
  const targetPeriod = board.target?.period;
  const fallback = targetPeriod === undefined || targetPeriod === 'day' ? 'week' : targetPeriod;

  return { period: chosen ?? fallback, choose: setChosen };
}

export function usePeriodSummary(
  boardId: string,
  period: Period | null,
  calendar: WorkspaceCalendar,
  keepOtherPeriod: boolean,
) {
  const clients = useClients();
  const { today, weekStart } = calendar;

  return useQuery<PeriodSummary>({
    queryKey: boardKeys.period(boardId, period ?? 'week', today, weekStart),
    queryFn: async ({ signal }) =>
      summarizePeriod(clients, boardId, period ?? 'week', today, signal),
    enabled: period !== null,
    placeholderData: (previous) =>
      keepOtherPeriod || previous?.period === period ? previous : undefined,
  });
}
