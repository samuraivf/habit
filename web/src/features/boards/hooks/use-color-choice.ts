import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { useShownBusy } from '@/hooks/use-shown-busy';
import { useClients } from '@/lib/api-context';

import { changeBoardColor } from '../api/boards';
import { boardChangeMessage } from '../errors';
import type { Board, BoardColor } from '../types';
import { latestVersion } from '../utils/version';
import { useRefreshAfterFailedChange, useRefreshBoards } from './use-boards';

export function useColorChoice(board: Board, onClose: () => void) {
  const clients = useClients();
  const refresh = useRefreshBoards();
  const refreshAfterFailure = useRefreshAfterFailedChange();
  const [chosen, setChosen] = useState<BoardColor | null>(null);
  const queued = useRef<BoardColor | null>(null);
  const saving = useRef(false);

  const change = useMutation({
    mutationFn: async ({ color, version }: { color: BoardColor; version: bigint }) =>
      changeBoardColor(
        clients,
        { ...board, version: latestVersion(board.version, version) },
        color,
      ),
    onError: refreshAfterFailure,
  });

  async function saveFrom(color: BoardColor, version: bigint): Promise<void> {
    queued.current = null;

    const saved = await change.mutateAsync({ color, version });

    await refresh();

    const later = queued.current;

    if (later !== null && later !== color) {
      await saveFrom(later, saved);
    }
  }

  async function saveLatest(first: BoardColor) {
    saving.current = true;

    try {
      await saveFrom(first, board.version);
      onClose();
    } catch {
      setChosen(null);
    } finally {
      saving.current = false;
    }
  }

  return {
    shown: chosen ?? board.color,
    pending: useShownBusy(change.isPending),
    failure: change.isError
      ? boardChangeMessage(
          change.error,
          'The color change was not confirmed. Check the selected color or try again.',
        )
      : null,
    close: () => {
      if (saving.current) {
        return;
      }

      if (change.isError) {
        void refresh();
      }

      onClose();
    },
    select: (color: BoardColor) => {
      setChosen(color);

      if (saving.current) {
        queued.current = color;

        return;
      }

      if (color === board.color) {
        onClose();

        return;
      }

      void saveLatest(color);
    },
  };
}
