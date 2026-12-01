import type { ReactNode } from 'react';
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
import { Input } from '@/components/ui/input';

import type { useBoardForm } from '../hooks/use-board-form';
import { boardNameMaxLength } from '../schemas';
import { nameHint, unitFor } from '../utils/labels';
import { filled } from '../utils/required';
import { amountRule, customUnitMaxLength, unitLimits, unitsOf } from '../utils/units';
import { AmountInput } from './amount-input';
import { ColorSwatches } from './color-swatches';
import { UnitPicker } from './unit-picker';

type BoardFormProps = {
  board: ReturnType<typeof useBoardForm>;
  sessionExpired: boolean;
  notice: ReactNode;
};

export function BoardForm({ board, sessionExpired, notice }: BoardFormProps) {
  const { form, open, setOpen, saving, created, submit, chooseUnit } = board;
  const { errors } = form.formState;
  const [name, unit, clickAmount] = form.watch(['name', 'unit', 'clickAmount']);
  const units = unitsOf(unit);
  const limits = unitLimits(unit);

  return (
    <Dialog open={open && !sessionExpired} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New activity board</DialogTitle>
          <DialogDescription>
            Each tap on the board’s + button adds the amount per tap to today.
          </DialogDescription>
        </DialogHeader>

        {notice}

        <form
          noValidate
          aria-label="Create an activity board"
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-[18px]"
        >
          <fieldset className="flex min-w-0 flex-col gap-[18px] border-0 p-0">
            <FormField
              label="Name"
              hint={nameHint(name, boardNameMaxLength)}
              error={errors.name?.message}
            >
              {(control) => (
                <Input
                  {...control}
                  {...form.register('name')}
                  autoComplete="off"
                  placeholder="Guitar practice"
                />
              )}
            </FormField>

            <div className="grid gap-[18px] sm:grid-cols-2 sm:gap-3">
              <FormField
                label="Unit"
                hint={`Pick one, or type a word of up to ${String(customUnitMaxLength)} letters`}
                error={errors.unit?.message}
              >
                {(control) => (
                  <Controller
                    control={form.control}
                    name="unit"
                    render={({ field }) => (
                      <UnitPicker
                        ref={field.ref}
                        control={control}
                        value={field.value}
                        onChange={chooseUnit}
                        onBlur={field.onBlur}
                      />
                    )}
                  />
                )}
              </FormField>

              <FormField
                label="Amount per tap"
                hint={unit === '' ? 'Added by each tap' : amountRule(limits, units)}
                error={errors.clickAmount?.message}
              >
                {(control) => (
                  <Controller
                    control={form.control}
                    name="clickAmount"
                    render={({ field }) => (
                      <AmountInput
                        control={control}
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        limits={limits}
                        suffix={unit === '' ? '' : unitFor(clickAmount, units)}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    )}
                  />
                )}
              </FormField>
            </div>

            <div className="flex flex-col gap-2">
              <span className="ty-sm font-medium">Color</span>
              <Controller
                control={form.control}
                name="color"
                render={({ field }) => (
                  <ColorSwatches label="Color" value={field.value} onChange={field.onChange} />
                )}
              />
            </div>
          </fieldset>

          <FormAlert message={errors.root?.message} />
          <FormNote
            message={
              created === null
                ? null
                : `“${created}” was created. Create board again to also add this one.`
            }
          />

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" aria-busy={saving} disabled={!filled(name, unit, clickAmount)}>
              {saving ? 'Creating…' : 'Create board'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
