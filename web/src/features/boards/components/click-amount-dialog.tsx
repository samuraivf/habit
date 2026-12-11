import { Controller } from 'react-hook-form';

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

import { useClickAmountForm } from '../hooks/use-click-amount-form';
import type { Board } from '../types';
import { unitFor } from '../utils/labels';
import { filled } from '../utils/required';
import { amountRule, unitLimits } from '../utils/units';
import { AmountInput } from './amount-input';

type ClickAmountDialogProps = {
  board: Board;
  hidden: boolean;
  onClose: () => void;
};

export function ClickAmountDialog({ board, hidden, onClose }: ClickAmountDialogProps) {
  const change = useClickAmountForm(board, onClose);
  const { errors } = change.form.formState;
  const clickAmount = change.form.watch('clickAmount');
  const limits = unitLimits(board.unit);

  return (
    <Dialog
      open={!hidden}
      onOpenChange={(open) => {
        if (!open) {
          change.close();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Amount per tap for {board.name}</DialogTitle>
          <DialogDescription>
            New taps add this amount. Recorded entries keep theirs.
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          aria-label={`Edit the amount per tap of ${board.name}`}
          onSubmit={(event) => void change.submit(event)}
          className="flex flex-col gap-[18px]"
        >
          <fieldset className="min-w-0 border-0 p-0">
            <FormField
              label="Amount per tap"
              hint={amountRule(limits, board)}
              error={errors.clickAmount?.message}
            >
              {(control) => (
                <Controller
                  control={change.form.control}
                  name="clickAmount"
                  render={({ field }) => (
                    <AmountInput
                      control={control}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      limits={limits}
                      suffix={unitFor(field.value, board)}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              )}
            </FormField>
          </fieldset>

          <FormAlert message={errors.root?.message} />
          <FormNote
            message={
              change.savedEarlier
                ? 'The earlier amount was saved. Save again to keep this one.'
                : null
            }
          />

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={change.close}>
              Cancel
            </Button>
            <Button type="submit" aria-busy={change.saving} disabled={!filled(clickAmount)}>
              {change.saving ? 'Saving…' : 'Save amount'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
