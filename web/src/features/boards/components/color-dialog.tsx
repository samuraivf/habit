import { FormAlert } from '@/components/form-alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { useColorChoice } from '../hooks/use-color-choice';
import type { Board } from '../types';
import { ColorSwatches } from './color-swatches';

type ColorDialogProps = {
  board: Board;
  hidden: boolean;
  onClose: () => void;
};

export function ColorDialog({ board, hidden, onClose }: ColorDialogProps) {
  const choice = useColorChoice(board, onClose);

  return (
    <Dialog
      open={!hidden}
      onOpenChange={(open) => {
        if (!open) {
          choice.close();
        }
      }}
    >
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Color for {board.name}</DialogTitle>
          <DialogDescription>The grid, record button and dot use this color.</DialogDescription>
        </DialogHeader>

        <ColorSwatches label="Board color" value={choice.shown} onChange={choice.select} />

        <p className="ty-xs text-muted-foreground min-h-4" aria-live="polite">
          {choice.pending ? 'Saving color…' : ''}
        </p>

        <FormAlert message={choice.failure} />
      </DialogContent>
    </Dialog>
  );
}
