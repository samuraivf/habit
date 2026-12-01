import { describe, expect, it } from 'vitest';

import { gridStep } from '@/features/boards/utils/grid-keys';

describe('grid keys', () => {
  it.each([
    ['ArrowUp', -1],
    ['ArrowDown', 1],
    ['ArrowLeft', -7],
    ['ArrowRight', 7],
    ['Enter', null],
  ] as const)('moves %s by %s days', (key, step) => {
    expect(gridStep(key)).toBe(step);
  });
});
