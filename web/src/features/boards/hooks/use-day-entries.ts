import { Code } from '@connectrpc/connect';
import { useState } from 'react';

import { hasCode } from '@/lib/api-client';
import { useClients } from '@/lib/api-context';

import { removeEntry, updateEntry } from '../api/entries';
import type { Entry, EntryInput } from '../types';
import { draftedEntries } from '../utils/drafts';
import { useRefreshBoards } from './use-boards';

export function useDayEntries(
  boardId: string,
  loaded: readonly Entry[],
  loadedSuccessfully: boolean,
) {
  const clients = useClients();
  const refresh = useRefreshBoards();
  const [drafts, setDrafts] = useState<ReadonlyMap<string, Entry>>(() => new Map());
  const [editing, setEditing] = useState<string | null>(null);

  function keepDraft(entry: Entry) {
    setDrafts((current) => new Map(current).set(entry.id, entry));
  }

  function dropDraft(id: string) {
    setDrafts((current) => new Map([...current].filter(([draftId]) => draftId !== id)));
  }

  return {
    entries: draftedEntries(loaded, drafts, loadedSuccessfully),
    editing,
    edit: (entry: Entry) => {
      keepDraft(entry);
      setEditing(entry.id);
    },
    stopEditing: () => {
      setEditing(null);
    },
    keepDraft,
    dropDraft,
    save: async (entry: Entry, input: EntryInput): Promise<Entry> => {
      try {
        const saved = await updateEntry(clients, boardId, entry, input);

        dropDraft(entry.id);

        return saved;
      } finally {
        await refresh();
      }
    },
    remove: async (entry: Entry): Promise<void> => {
      try {
        await removeEntry(clients, boardId, entry);
        dropDraft(entry.id);
      } catch (error: unknown) {
        if (!hasCode(error, Code.NotFound)) {
          throw error;
        }

        dropDraft(entry.id);
      } finally {
        await refresh();
      }
    },
  };
}
