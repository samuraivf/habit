import { skipToken, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { useClients } from '@/lib/api-context';

import { listDayEntries } from '../api/entries';
import { boardKeys } from '../api/query-keys';
import type { Board, DaySelection } from '../types';

export function useDaySelection(boards: Board[] | undefined) {
  const clients = useClients();
  const [selected, setSelected] = useState<DaySelection | null>(null);

  const selection = selected && {
    board: boards?.find((board) => board.id === selected.board.id) ?? selected.board,
    date: selected.date,
  };

  const entries = useQuery({
    queryKey: boardKeys.day(selected?.board.id ?? '', selected?.date ?? ''),
    queryFn: selected
      ? async ({ signal }) => listDayEntries(clients, selected.board.id, selected.date, signal)
      : skipToken,
  });

  return {
    selection,
    entries,
    selectedDate: (boardId: string) => (selected?.board.id === boardId ? selected.date : null),
    select: (board: Board, date: string) => {
      setSelected({ board, date });
    },
    close: () => {
      setSelected(null);
    },
  };
}
