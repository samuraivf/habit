import { cn } from 'cn';
import { Pencil, Trash2 } from 'lucide-react';
import { Controller } from 'react-hook-form';

import { FormAlert } from '@/components/form-alert';
import { FormField } from '@/components/form-field';
import { FormNote } from '@/components/form-note';
import { Button } from '@/components/ui/button';

import { useEntryEditor } from '../hooks/use-entry-editor';
import type { Entry, EntryInput, Units } from '../types';
import { amountLabel, entryTime, unitFor } from '../utils/labels';
import { filled } from '../utils/required';
import { dayRoom, entryRule, unitLimits } from '../utils/units';
import { AmountInput } from './amount-input';

type EntryRowProps = {
  entry: Entry;
  units: Units;
  dayTotal: string;
  timeZone: string;
  readOnly: boolean;
  unavailable: boolean;
  editing: boolean;
  onStartEdit: () => void;
  onDone: () => void;
  onEdit: (entry: Entry) => void;
  onDiscard: () => void;
  onSave: (entry: Entry, input: EntryInput) => Promise<Entry>;
  onRemove: (entry: Entry) => Promise<void>;
};

export function EntryRow({
  entry,
  units,
  dayTotal,
  timeZone,
  readOnly,
  unavailable,
  editing,
  onStartEdit,
  onDone,
  ...handlers
}: EntryRowProps) {
  const limits = unitLimits(units.unit);
  const room = dayRoom(dayTotal, entry.amount, limits);
  const editor = useEntryEditor({ entry, units, room, unavailable, editing, onDone, ...handlers });
  const { errors } = editor.form.formState;
  const amount = editor.form.watch('amount');
  const time = entry.recordedAt ? entryTime(entry.recordedAt, timeZone) : '';
  const label = amountLabel(entry.amount, units);

  if (editing && !readOnly) {
    return (
      <li className="bg-muted flex flex-col gap-3 p-3">
        <form
          noValidate
          aria-label={`Edit the entry of ${label}${time ? ` at ${time}` : ''}`}
          onSubmit={(event) => void editor.save(event)}
          className="flex flex-col gap-3"
        >
          <fieldset className="flex min-w-0 flex-wrap items-end gap-2 border-0 p-0">
            <FormField
              label="Amount"
              hint={entryRule(room, limits, units)}
              error={errors.amount?.message}
              className="min-w-40 flex-1"
            >
              {(control) => (
                <Controller
                  control={editor.form.control}
                  name="amount"
                  render={({ field }) => (
                    <AmountInput
                      control={control}
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      limits={limits}
                      suffix={unitFor(field.value, units)}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                    />
                  )}
                />
              )}
            </FormField>

            <div className="flex gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={editor.cancel}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                aria-busy={editor.saving}
                disabled={editor.locked || !filled(amount)}
              >
                {editor.saving ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </fieldset>

          <EntryProblems editor={editor} unavailable={unavailable} message={errors.root?.message} />
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 px-3 py-2">
      <div className="flex min-h-9 items-center gap-3">
        <span className="ty-sm text-muted-foreground w-11 flex-none tabular-nums">{time}</span>
        <span
          className={cn(
            'min-w-0 flex-1 font-medium wrap-anywhere',
            unavailable && 'text-muted-foreground line-through',
          )}
        >
          {label}
        </span>

        {!readOnly && (
          <div className="flex gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Correct amount of ${label}${time ? ` at ${time}` : ''}`}
              disabled={editor.locked}
              onClick={onStartEdit}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Remove entry of ${label}${time ? ` at ${time}` : ''}`}
              aria-busy={editor.removing}
              disabled={editor.locked}
              className="hover:text-danger"
              onClick={() => void editor.remove()}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      <EntryProblems editor={editor} unavailable={unavailable} message={errors.root?.message} />
    </li>
  );
}

type EntryProblemsProps = {
  editor: ReturnType<typeof useEntryEditor>;
  unavailable: boolean;
  message: string | undefined;
};

function EntryProblems({ editor, unavailable, message }: EntryProblemsProps) {
  return (
    <>
      {unavailable && (
        <div className="ty-xs text-muted-foreground flex flex-wrap items-center gap-2">
          <span role="alert">This entry was removed on another device.</span>
          <Button type="button" size="xs" variant="secondary" onClick={editor.discard}>
            Discard
          </Button>
        </div>
      )}

      {editor.versionChanged && (
        <div className="ty-xs text-warn flex flex-wrap items-center gap-2">
          <span role="alert">This entry changed on another device.</span>
          <Button type="button" size="xs" variant="secondary" onClick={editor.loadLatest}>
            Load latest
          </Button>
        </div>
      )}

      {!unavailable && !editor.versionChanged && <FormAlert message={message} className="ty-xs" />}

      <FormNote
        message={
          editor.savedEarlier ? 'The earlier amount was saved. Save again to keep this one.' : null
        }
        className="ty-xs"
      />
    </>
  );
}
