import { describe, expect, it } from 'vitest';

import {
  addDays,
  calendarDate,
  displayDate,
  isoDate,
  protoDate,
  shortDate,
  workspaceDate,
} from '@/utils/calendar';

describe('calendar', () => {
  it('moves across month and leap-year boundaries', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
  });

  it.each(['2025-02-29', '2025-13-01', '25-01-01', '0000-01-01', 'today'])(
    'rejects %s',
    (value) => {
      expect(() => calendarDate(value)).toThrow('is not a calendar date');
    },
  );

  it('gives the same instant a different day in different workspaces', () => {
    const instant = new Date('2026-01-01T10:30:00Z');

    expect(workspaceDate('Pacific/Kiritimati', instant)).toBe('2026-01-02');
    expect(workspaceDate('Pacific/Pago_Pago', instant)).toBe('2025-12-31');
  });

  it('converts between ISO days and protobuf dates', () => {
    const date = protoDate('0042-07-09');

    expect([date.year, date.month, date.day]).toStrictEqual([42, 7, 9]);
    expect(isoDate(date)).toBe('0042-07-09');
  });

  it('rejects a missing protobuf date', () => {
    expect(() => isoDate()).toThrow('The server returned a value without a date.');
  });

  it('names the day in the design format without shifting it by the local timezone', () => {
    expect(displayDate('2026-03-01', '2026-11-16')).toBe('Sunday, 1 March');
    expect(shortDate('2026-11-16', '2026-11-16')).toBe('Mon 16 Nov');
  });

  it('adds the year to a day from another year', () => {
    expect(displayDate('2025-12-31', '2026-01-01')).toBe('Wednesday, 31 December 2025');
    expect(shortDate('2025-12-31', '2026-01-01')).toBe('Wed 31 Dec 2025');
  });
});
