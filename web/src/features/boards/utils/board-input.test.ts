import { describe, expect, it } from 'vitest';

import type { BoardInput } from '@/features/boards/types';
import { sameBoardInput } from '@/features/boards/utils/board-input';

describe('board input comparison', () => {
  const input: BoardInput = {
    name: 'Study',
    unit: 'hours',
    clickAmount: '1',
    color: 'teal',
  };

  it('matches identical input', () => {
    expect(sameBoardInput(input, { ...input })).toBe(true);
  });

  it.each([{ name: 'Read' }, { unit: 'pages' }, { clickAmount: '2' }, { color: 'rose' as const }])(
    'differs on %j',
    (change) => {
      expect(sameBoardInput(input, { ...input, ...change })).toBe(false);
    },
  );
});
