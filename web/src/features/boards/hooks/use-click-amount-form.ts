import { zodResolver } from '@hookform/resolvers/zod';

import { clickAmountSchema } from '../schemas';
import type { Board } from '../types';
import { toThousandths } from '../utils/amount';
import { useBoardChangeForm } from './use-board-change-form';

export function useClickAmountForm(board: Board, onClose: () => void) {
  return useBoardChangeForm(
    board,
    {
      resolver: zodResolver(clickAmountSchema(board)),
      values: { clickAmount: board.clickAmount },
      same: (left, right) => toThousandths(left.clickAmount) === toThousandths(right.clickAmount),
      failure: 'The new amount per tap was not confirmed. Try again.',
    },
    onClose,
  );
}
