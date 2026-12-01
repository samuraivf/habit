import { describe, expect, it } from 'vitest';

import {
  fromPeriodMessage,
  nextPeriodStart,
  periodLabel,
  periods,
  targetLabel,
  toPeriodMessage,
} from '@/features/boards/utils/periods';
import { Period } from '@/gen/habit/v1/target_pb';

describe('periods', () => {
  it.each(periods)('round-trips %s', (period) => {
    expect(fromPeriodMessage(toPeriodMessage(period))).toBe(period);
  });

  it('reads an unspecified period as no period', () => {
    expect(fromPeriodMessage(Period.UNSPECIFIED)).toBeNull();
  });

  it.each([
    ['day', '2026-11-17', 'Tue 17 Nov 2026'],
    ['week', '2026-11-16', 'Week of Mon 16 Nov 2026'],
    ['month', '2026-11-01', 'November 2026'],
    ['year', '2026-01-01', '2026'],
  ] as const)('labels a %s starting %s', (period, start, label) => {
    expect(periodLabel(period, start)).toBe(label);
  });

  it.each([
    ['2.5', '2.5 hours per week'],
    ['1', '1 hour per week'],
    ['1.0', '1.0 hours per week'],
  ])('labels a target of %s with its unit and period', (amount, label) => {
    expect(targetLabel({ amount, period: 'week' }, { unit: 'hours', unitSingular: 'hour' })).toBe(
      label,
    );
  });

  it.each([
    ['day', 'monday', '2026-11-19', '2026-11-20'],
    ['week', 'monday', '2026-11-19', '2026-11-23'],
    ['week', 'sunday', '2026-11-19', '2026-11-22'],
    ['week', 'saturday', '2026-11-19', '2026-11-21'],
    ['week', 'saturday', '2026-11-21', '2026-11-28'],
    ['month', 'monday', '2026-12-31', '2027-01-01'],
    ['month', 'monday', '2028-01-31', '2028-02-01'],
    ['year', 'monday', '2026-11-19', '2027-01-01'],
  ] as const)(
    'starts the next %s (weeks from %s) after %s on %s',
    (period, weekStart, today, next) => {
      expect(nextPeriodStart(today, period, weekStart)).toBe(next);
    },
  );
});
