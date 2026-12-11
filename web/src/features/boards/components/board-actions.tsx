import { Archive, CirclePlus, Ellipsis, Palette, Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import type { Board } from '../types';

export type BoardDialog = 'color' | 'target' | 'rename' | 'click-amount';

type MenuDialog = Exclude<BoardDialog, 'target'>;

type BoardActionsProps = {
  board: Board;
  onOpen: (dialog: MenuDialog) => void;
  onArchive: () => void;
};

export function BoardActions({ board, onOpen, onArchive }: BoardActionsProps) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mr-2"
          aria-label={`Board actions for ${board.name}`}
        >
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[220px]">
        <DropdownMenuItem
          onSelect={() => {
            onOpen('color');
          }}
        >
          <Palette aria-hidden="true" />
          Change color
        </DropdownMenuItem>

        <DropdownMenuItem
          onSelect={() => {
            onOpen('rename');
          }}
        >
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>

        <DropdownMenuItem
          onSelect={() => {
            onOpen('click-amount');
          }}
        >
          <CirclePlus aria-hidden="true" />
          Change amount per tap
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem variant="destructive" onSelect={onArchive}>
          <Archive aria-hidden="true" />
          Archive
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
