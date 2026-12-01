import { describe, expect, it } from 'vitest';

import {
  currentZoneName,
  timeZoneLabel,
  timeZoneOptions,
  utcOffset,
} from '@/features/session/utils/time-zones';

const winter = new Date('2026-01-15T12:00:00Z');
const summer = new Date('2026-07-15T12:00:00Z');

describe('time zones', () => {
  it.each([
    ['UTC', winter, 'UTC'],
    ['Europe/Kyiv', winter, 'UTC+2'],
    ['Europe/Kyiv', summer, 'UTC+3'],
    ['Asia/Kolkata', winter, 'UTC+5:30'],
    ['America/Los_Angeles', winter, 'UTC-8'],
  ])('shows the offset of %s', (zone, now, offset) => {
    expect(utcOffset(zone, now)).toBe(offset);
  });

  it('labels a zone with readable words and its offset', () => {
    expect(timeZoneLabel({ id: 'America/Los_Angeles', offset: 'UTC-8' })).toBe(
      'America/Los Angeles (UTC-8)',
    );
  });

  it('lists the current zone and UTC once, sorted', () => {
    const ids = timeZoneOptions('Europe/Kyiv', winter).map((option) => option.id);

    expect(ids.filter((id) => id === 'Europe/Kyiv')).toHaveLength(1);
    expect(ids).toContain('UTC');
    expect(ids).toStrictEqual(ids.toSorted());
  });

  it.each([
    ['Europe/Kiev', 'Europe/Kyiv'],
    ['Asia/Calcutta', 'Asia/Kolkata'],
    ['Europe/Kyiv', 'Europe/Kyiv'],
  ])('names %s by its current name %s', (zone, current) => {
    expect(currentZoneName(zone)).toBe(current);
  });

  it('offers no zone under an old name', () => {
    const ids = timeZoneOptions('Europe/Kiev', winter).map((option) => option.id);

    expect(ids).not.toContain('Europe/Kiev');
    expect(ids.filter((id) => id === 'Europe/Kyiv')).toHaveLength(1);
  });
});
