import { useMutation } from '@tanstack/react-query';

import { useShownBusy } from '@/hooks/use-shown-busy';
import { useClients } from '@/lib/api-context';

import { archiveBoard, restoreBoard } from '../api/boards';
import { archiveFailureMessage } from '../errors';
import type { Board } from '../types';
import { useRefreshBoards } from './use-boards';

export function useBoardArchive(board: Board) {
  const clients = useClients();
  const refresh = useRefreshBoards();

  const change = useMutation({
    mutationFn: async (restore: boolean) => {
      try {
        await (restore ? restoreBoard(clients, board) : archiveBoard(clients, board));
      } finally {
        await refresh();
      }
    },
  });

  const pending = useShownBusy(change.isPending);

  return {
    pending,
    failure:
      change.isError && change.variables !== undefined
        ? archiveFailureMessage(change.error, change.variables)
        : null,
    toggle: () => {
      if (!change.isPending) {
        change.mutate(board.archived);
      }
    },
  };
}
