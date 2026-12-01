import { FormAlert } from '@/components/form-alert';
import { FormField } from '@/components/form-field';
import { FormNote } from '@/components/form-note';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

import { useRenameForm } from '../hooks/use-rename-form';
import { boardNameMaxLength } from '../schemas';
import type { Board } from '../types';
import { nameHint } from '../utils/labels';
import { filled } from '../utils/required';

type RenameDialogProps = {
  board: Board;
  hidden: boolean;
  onClose: () => void;
};

export function RenameDialog({ board, hidden, onClose }: RenameDialogProps) {
  const rename = useRenameForm(board, onClose);
  const { errors } = rename.form.formState;
  const name = rename.form.watch('name');

  return (
    <Dialog
      open={!hidden}
      onOpenChange={(open) => {
        if (!open) {
          rename.close();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename board</DialogTitle>
          <DialogDescription>
            The unit stays {board.unit}, so past entries keep their meaning.
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          aria-label={`Edit the name of ${board.name}`}
          onSubmit={(event) => void rename.submit(event)}
          className="flex flex-col gap-[18px]"
        >
          <fieldset className="min-w-0 border-0 p-0">
            <FormField
              label="Name"
              hint={nameHint(name, boardNameMaxLength)}
              error={errors.name?.message}
            >
              {(control) => (
                <Input {...control} {...rename.form.register('name')} autoComplete="off" />
              )}
            </FormField>
          </fieldset>

          <FormAlert message={errors.root?.message} />
          <FormNote
            message={
              rename.savedEarlier
                ? 'The earlier name was saved. Save again to keep this one.'
                : null
            }
          />

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={rename.close}>
              Cancel
            </Button>
            <Button type="submit" aria-busy={rename.saving} disabled={!filled(name)}>
              {rename.saving ? 'Saving…' : 'Save name'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
