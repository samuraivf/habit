import { BoardsWorkspace } from '@/features/boards/components/boards-workspace';
import type { BoardView } from '@/features/boards/types';

import { useWorkspace } from '../workspace-context';

function Boards({ view }: { view: BoardView }) {
  const { identity, today, sessionExpired, notice } = useWorkspace();

  return (
    <BoardsWorkspace
      view={view}
      calendar={{ today, timeZone: identity.timeZone, weekStart: identity.weekStart }}
      sessionExpired={sessionExpired}
      notice={notice}
    />
  );
}

export function Activities() {
  return <Boards view="active" />;
}

export function ArchivedBoards() {
  return <Boards view="archived" />;
}
