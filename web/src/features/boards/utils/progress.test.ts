import { describe, expect, it } from 'vitest';

import {
  historyStart,
  progressGrid,
  progressIntensity,
  startOfWeek,
} from '@/features/boards/utils/progress';

const units = { unit: 'hours', unitSingular: 'hour' };

describe('progress intensity', () => {
  it.each([
    [0n, 0],
    [1n, 1],
    [1000n, 1],
    [1001n, 2],
    [2000n, 2],
    [2001n, 3],
    [3001n, 4],
    [4001n, 5],
    [5000n, 5],
  ] as const)('maps %s thousandths of a 5000 busiest day to level %s', (amount, level) => {
    expect(progressIntensity(amount, 5000n)).toBe(level);
  });

  it('rejects a busiest day below the amount', () => {
    expect(() => progressIntensity(2n, 1n)).toThrow(
      'The busiest day must hold at least the given amount.',
    );
  });
});

describe('week start', () => {
  it.each([
    ['monday', '2026-11-16'],
    ['sunday', '2026-11-15'],
    ['saturday', '2026-11-14'],
  ] as const)('starts a %s week on %s', (weekStart, start) => {
    expect(startOfWeek('2026-11-18', weekStart)).toBe(start);
    expect(startOfWeek(start, weekStart)).toBe(start);
  });

  it('starts the history 52 weeks before the current week', () => {
    expect(historyStart('2026-11-18', 'monday')).toBe('2025-11-17');
    expect(historyStart('2026-11-18', 'sunday')).toBe('2025-11-16');
  });
});

describe('progress grid', () => {
  const grid = progressGrid('2026-11-18', 'monday', units, [
    { date: '2026-11-17', amountLabel: '2.5', entryCount: 3, intensity: 3 },
    { date: '2026-11-16', amountLabel: '1', entryCount: 1, intensity: 1 },
  ]);
  const cells = grid.weeks.flatMap((week) => week.cells);

  it('shows 53 weeks of 7 days with the current week last', () => {
    expect(grid.weeks).toHaveLength(53);
    expect(grid.weeks.every((week) => week.cells.length === 7)).toBe(true);
    expect(grid.weeks.at(-1)?.start).toBe('2026-11-16');
  });

  it('labels every other weekday row from the week start', () => {
    expect(grid.dayLabels).toStrictEqual(['Mon', '', 'Wed', '', 'Fri', '', 'Sun']);
    expect(progressGrid('2026-11-18', 'sunday', units, []).dayLabels).toStrictEqual([
      'Sun',
      '',
      'Tue',
      '',
      'Thu',
      '',
      'Sat',
    ]);
  });

  it.each([
    [
      'the last week holds the 1st',
      '2026-12-01',
      'Dec 0, Jan 4, Feb 8, Mar 12, Apr 17, May 21, Jun 26, Jul 30, Aug 34, Sep 39, Oct 43, Nov 47, Dec 52',
    ],
    [
      'the first month has room',
      '2026-12-09',
      'Dec 0, Jan 3, Feb 7, Mar 11, Apr 16, May 20, Jun 25, Jul 29, Aug 33, Sep 38, Oct 42, Nov 46, Dec 51',
    ],
    [
      'the first month has no room',
      '2026-11-18',
      'Dec 2, Jan 6, Feb 10, Mar 14, Apr 19, May 23, Jun 28, Jul 32, Aug 36, Sep 41, Oct 45, Nov 49',
    ],
  ])('labels each month once when %s', (_case, date, labels) => {
    const labelled = progressGrid(date, 'monday', units, [])
      .weeks.map((week, index) => ({ index, label: week.monthLabel }))
      .filter((week) => week.label)
      .map((week) => `${week.label} ${String(week.index)}`);

    expect(labelled.join(', ')).toBe(labels);
  });

  it('describes recorded, empty, today and future days', () => {
    const day = (date: string) => cells.find((cell) => cell.date === date);

    expect(day('2026-11-17')).toMatchObject({
      intensity: 3,
      label: 'Tue 17 Nov: 2.5 hours, 3 entries',
    });
    expect(day('2026-11-16')?.label).toBe('Mon 16 Nov: 1 hour, 1 entry');
    expect(day('2026-11-18')).toMatchObject({
      today: true,
      label: 'Wed 18 Nov: nothing recorded',
    });
    expect(cells.filter((cell) => cell.future).map((cell) => cell.date)).toStrictEqual([
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
    ]);
    expect(day('2025-11-17')?.label).toBe('Mon 17 Nov 2025: nothing recorded');
  });
});
