import { Controller } from 'react-hook-form';

import { FormAlert } from '@/components/form-alert';
import { FormField } from '@/components/form-field';
import { FormNote } from '@/components/form-note';
import { Segmented } from '@/components/segmented';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { displayDate } from '@/utils/calendar';

import { useTargetForm } from '../hooks/use-target-form';
import type { Board, WorkspaceCalendar } from '../types';
import { amountLabel, scheduledTargetNote, unitFor } from '../utils/labels';
import { nextPeriodStart, periodNames, periods, targetLabel } from '../utils/periods';
import { filled } from '../utils/required';
import { amountRule, periodLimits, unitLimits } from '../utils/units';
import { AmountInput } from './amount-input';

const periodOptions = periods.map((period) => ({ value: period, label: periodNames[period] }));

type TargetDialogProps = {
  board: Board;
  calendar: WorkspaceCalendar;
  hidden: boolean;
  onClose: () => void;
};

export function TargetDialog({ board, calendar, hidden, onClose }: TargetDialogProps) {
  const target = useTargetForm(board, onClose);
  const { errors } = target.form.formState;
  const [period, amount] = target.form.watch(['period', 'amount']);
  const limits = periodLimits(unitLimits(board.unit), period);
  const next = displayDate(
    nextPeriodStart(calendar.today, period, calendar.weekStart),
    calendar.today,
  );
  const scheduled = board.scheduledTarget;

  return (
    <Dialog
      open={!hidden}
      onOpenChange={(open) => {
        if (!open) {
          target.close();
        }
      }}
    >
      <DialogContent data-board-color={board.color}>
        <DialogHeader>
          <DialogTitle>Target for {board.name}</DialogTitle>
          <DialogDescription>
            {board.target ? `Current: ${targetLabel(board.target, board)}` : 'No target yet'}
            {scheduled &&
              ` · ${scheduledTargetNote(scheduled, board, displayDate(scheduled.start, calendar.today))}`}
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          aria-label={`Target for ${board.name}`}
          onSubmit={(event) => void target.submit(event)}
          className="flex flex-col gap-[18px]"
        >
          <fieldset className="flex min-w-0 flex-col gap-[18px] border-0 p-0">
            <Controller
              control={target.form.control}
              name="period"
              render={({ field }) => (
                <Segmented
                  label="Target period"
                  value={field.value}
                  options={periodOptions}
                  onChange={target.choosePeriod}
                />
              )}
            />

            <FormField
              label="Amount"
              hint={amountRule(limits, board, ` a ${period}`)}
              error={errors.amount?.message}
            >
              {(control) => (
                <Controller
                  control={target.form.control}
                  name="amount"
                  render={({ field }) => (
                    <AmountInput
                      control={control}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      limits={limits}
                      suffix={`${unitFor(field.value, board)} per ${period}`}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              )}
            </FormField>

            <Controller
              control={target.form.control}
              name="applyToCurrentPeriod"
              render={({ field }) => (
                <label className="ty-sm flex items-start gap-2.5">
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => {
                      field.onChange(checked === true);
                    }}
                    className="mt-0.5"
                  />
                  <span className="flex flex-col gap-0.5">
                    Apply to the current {period} too
                    <span className="ty-xs text-muted-foreground">
                      {field.value
                        ? `This ${period} is judged by the new target.`
                        : `Otherwise the new target starts on ${next}.${board.target ? ` This ${period} keeps ${amountLabel(board.target.amount, board)}.` : ''}`}
                    </span>
                  </span>
                </label>
              )}
            />
          </fieldset>

          <FormAlert message={errors.root?.message} />
          <FormNote
            message={
              target.savedEarlier
                ? 'The earlier target was saved. Save again to keep this one.'
                : null
            }
          />

          <DialogFooter>
            {(board.target !== null || target.removing) && (
              <Button
                type="button"
                variant="destructive-ghost"
                className="sm:mr-auto"
                aria-busy={target.removing}
                onClick={() => {
                  void target.remove();
                }}
              >
                {target.removing ? 'Removing…' : 'Remove target'}
              </Button>
            )}

            <Button type="button" variant="ghost" className="max-sm:hidden" onClick={target.close}>
              Cancel
            </Button>

            <Button
              type="submit"
              aria-busy={target.saving && !target.removing}
              disabled={!filled(amount)}
            >
              {target.saving && !target.removing ? 'Saving…' : 'Save target'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
