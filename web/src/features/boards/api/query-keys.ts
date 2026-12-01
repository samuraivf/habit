import type { QueryKey } from '@tanstack/react-query';

import type { BoardView, Period, WeekStart } from '../types';

export const boardKeys = {
  all: ['boards'] as const,
  list: (view: BoardView, today: string, weekStart: WeekStart) =>
    ['boards', 'list', view, today, weekStart] as const,
  day: (boardId: string, date: string) => ['boards', 'day', boardId, date] as const,
  period: (boardId: string, period: Period, date: string, weekStart: WeekStart) =>
    ['boards', 'period', boardId, period, date, weekStart] as const,
};

export function isListKey(key: QueryKey | undefined, view: BoardView): boolean {
  return key?.[0] === 'boards' && key[1] === 'list' && key[2] === view;
}
