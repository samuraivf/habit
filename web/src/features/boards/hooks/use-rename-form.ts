import { zodResolver } from '@hookform/resolvers/zod';

import { renameSchema } from '../schemas';
import type { Board } from '../types';
import { useBoardChangeForm } from './use-board-change-form';

export function useRenameForm(board: Board, onClose: () => void) {
  return useBoardChangeForm(
    board,
    {
      resolver: zodResolver(renameSchema),
      values: { name: board.name },
      same: (left, right) => left.name === right.name,
      failure: 'The new name was not confirmed. Try again.',
    },
    onClose,
  );
}
