import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { useLatestSubmit } from '@/hooks/use-latest-submit';
import { useShownBusy } from '@/hooks/use-shown-busy';

import { entryChangeMessage } from '../errors';
import { entrySchema } from '../schemas';
import type { Entry, EntryInput, Units } from '../types';

type EntryEditorOptions = {
  entry: Entry;
  units: Units;
  room: string;
  unavailable: boolean;
  editing: boolean;
  onEdit: (entry: Entry) => void;
  onDiscard: () => void;
  onSave: (entry: Entry, input: EntryInput) => Promise<Entry>;
  onRemove: (entry: Entry) => Promise<void>;
  onDone: () => void;
};

export function useEntryEditor({
  entry,
  units,
  room,
  unavailable,
  editing,
  onEdit,
  onDiscard,
  onSave,
  onRemove,
  onDone,
}: EntryEditorOptions) {
  const [original, setOriginal] = useState(entry);

  const form = useForm<EntryInput>({
    mode: 'onTouched',
    resolver: zodResolver(entrySchema(units, room)),
    defaultValues: values(entry),
  });

  const versionChanged = entry.version > original.version;
  const latestSaved = useRef(original);

  const latest = useLatestSubmit(
    form,
    async (input) => {
      if (versionChanged || unavailable) {
        return false;
      }

      try {
        const saved = await onSave(latestSaved.current, input);

        latestSaved.current = saved;
        setOriginal(saved);

        return true;
      } catch (error: unknown) {
        form.setError('root', {
          message: entryChangeMessage(
            error,
            'The change was not confirmed. Your draft is preserved; try again.',
          ),
        });

        return false;
      }
    },
    () => {
      form.reset(values(latestSaved.current));
      onDone();
    },
  );

  useEffect(() => {
    if (editing) {
      form.setFocus('amount', { shouldSelect: true });
    }
  }, [editing, form]);

  async function remove() {
    if (versionChanged || unavailable) {
      return;
    }

    await latest.exclusive(removeEntry);
  }

  async function removeEntry(): Promise<boolean> {
    onEdit(latestSaved.current);
    form.clearErrors('root');

    try {
      await onRemove(latestSaved.current);

      return true;
    } catch (error: unknown) {
      form.setError('root', {
        message: entryChangeMessage(
          error,
          'The removal was not confirmed. Check the day or try again.',
        ),
      });

      return false;
    }
  }

  return {
    form,
    saving: useShownBusy(latest.runningKind === 'submit'),
    removing: useShownBusy(latest.runningKind === 'action'),
    savedEarlier: latest.savedEarlier !== null,
    versionChanged,
    locked: versionChanged || unavailable,
    save: latest.submit,
    remove,
    cancel: () => {
      const shown = values(latestSaved.current);

      latest.abandon(() => {
        if (form.getValues('amount') === shown.amount) {
          form.reset(values(latestSaved.current));
        }
      });
      form.reset(shown);
      onDiscard();
      onDone();
    },
    discard: () => {
      onDiscard();
      onDone();
    },
    loadLatest: () => {
      latestSaved.current = entry;
      setOriginal(entry);
      form.reset(values(entry));
      onDiscard();
    },
  };
}

function values(entry: Entry): EntryInput {
  return { amount: entry.amount };
}
