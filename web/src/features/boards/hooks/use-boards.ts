import { Code } from '@connectrpc/connect';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { hasCode } from '@/lib/api-client';
import { useClients } from '@/lib/api-context';

import { listBoards } from '../api/boards';
import { boardKeys, isListKey } from '../api/query-keys';
import type { BoardView, WeekStart } from '../types';

const otherView = { active: 'archived', archived: 'active' } as const satisfies Record<
  BoardView,
  BoardView
>;

export function useBoards(view: BoardView, today: string, weekStart: WeekStart) {
  const clients = useClients();

  const shown = useQuery({
    queryKey: boardKeys.list(view, today, weekStart),
    queryFn: async ({ signal }) => listBoards(clients, view, today, weekStart, signal),
    placeholderData: (previous, previousQuery) =>
      isListKey(previousQuery?.queryKey, view) ? previous : undefined,
  });

  useQuery({
    queryKey: boardKeys.list(otherView[view], today, weekStart),
    queryFn: async ({ signal }) => listBoards(clients, otherView[view], today, weekStart, signal),
    enabled: shown.isSuccess && !shown.isPlaceholderData,
  });

  return shown;
}

export function useRefreshBoards(): () => Promise<void> {
  const queryClient = useQueryClient();

  return useCallback(
    async () => queryClient.invalidateQueries({ queryKey: boardKeys.all }),
    [queryClient],
  );
}

export function useRefreshAfterFailedChange(): (error: unknown) => Promise<void> {
  const refresh = useRefreshBoards();

  return useCallback(
    async (error: unknown) => {
      if (!hasCode(error, Code.FailedPrecondition)) {
        await refresh();
      }
    },
    [refresh],
  );
}
