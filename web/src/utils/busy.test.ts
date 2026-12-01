import { describe, expect, it } from 'vitest';

import { busyShownRemainingMs } from './busy';

describe('busyShownRemainingMs', () => {
  it.each([
    { busyFor: 0, remaining: 0 },
    { busyFor: 299, remaining: 0 },
    { busyFor: 300, remaining: 500 },
    { busyFor: 450, remaining: 350 },
    { busyFor: 800, remaining: 0 },
    { busyFor: 2000, remaining: 0 },
  ])('waits $remaining ms after $busyFor ms of work', ({ busyFor, remaining }) => {
    expect(busyShownRemainingMs(1000, 1000 + busyFor)).toBe(remaining);
  });
});
