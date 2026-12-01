import { describe, expect, it } from 'vitest';

import type { Entry } from '@/features/boards/types';
import { draftedEntries } from '@/features/boards/utils/drafts';

function entry(id: string): Entry {
  return { id, amount: '1', date: '2026-11-16', recordedAt: null, version: 1n };
}

describe('drafted entries', () => {
  it('keeps a draft whose entry is no longer returned', () => {
    const kept = entry('kept');
    const moved = entry('moved');
    const drafts = new Map([
      ['kept', kept],
      ['moved', moved],
    ]);

    expect(draftedEntries([kept], drafts, true)).toStrictEqual([
      { entry: kept, unavailable: false },
      { entry: moved, unavailable: true },
    ]);
  });

  it('does not mark drafts unavailable before the entries load', () => {
    const moved = entry('moved');

    expect(draftedEntries([], new Map([['moved', moved]]), false)).toStrictEqual([
      { entry: moved, unavailable: false },
    ]);
  });
});
