import type { Entry } from '../types';

export type DraftedEntry = {
  entry: Entry;
  unavailable: boolean;
};

export function draftedEntries(
  loaded: readonly Entry[],
  drafts: ReadonlyMap<string, Entry>,
  loadedSuccessfully: boolean,
): readonly DraftedEntry[] {
  const loadedIds = new Set(loaded.map((entry) => entry.id));
  const missing = [...drafts.values()].filter((entry) => !loadedIds.has(entry.id));

  return [
    ...loaded.map((entry) => ({ entry, unavailable: false })),
    ...missing.map((entry) => ({ entry, unavailable: loadedSuccessfully })),
  ];
}
