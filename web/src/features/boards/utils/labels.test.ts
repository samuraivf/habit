import { describe, expect, it } from 'vitest';

import type { Board } from '@/features/boards/types';
import {
  nameHint,
  activeDaysLabel,
  amountLabel,
  dayEntriesLabel,
  entryCountLabel,
  entryTime,
  groupedAmount,
  recordActionLabel,
  recordButtonText,
  scheduledTargetNote,
} from '@/features/boards/utils/labels';

const units = { unit: 'sessions', unitSingular: 'session' };

describe('labels', () => {
  it.each([
    ['1', '1 session'],
    ['2', '2 sessions'],
    ['0', '0 sessions'],
    ['0.5', '0.5 sessions'],
    ['1.5', '1.5 sessions'],
  ])('names %s in the matching number', (amount, label) => {
    expect(amountLabel(amount, units)).toBe(label);
  });

  it.each([
    [0, '0 entries'],
    [1, '1 entry'],
    [3, '3 entries'],
  ])('counts %s entries', (count, label) => {
    expect(entryCountLabel(count)).toBe(label);
  });

  it('counts active days', () => {
    expect(activeDaysLabel(1)).toBe('1 active day');
    expect(activeDaysLabel(214)).toBe('214 active days');
  });
});

describe('day entries', () => {
  it.each([
    [0, true, 'no entries yet'],
    [0, false, 'no entries'],
    [1, true, '1 entry'],
    [3, false, '3 entries'],
  ] as const)('labels %s entries (today: %s) as %s', (count, isToday, label) => {
    expect(dayEntriesLabel(count, isToday)).toBe(label);
  });

  it.each([
    ['Europe/Kyiv', '09:12'],
    ['America/Los_Angeles', '23:12'],
    ['Asia/Kolkata', '12:42'],
  ])('shows the recording time in %s as %s', (timeZone, time) => {
    expect(entryTime(new Date('2026-11-16T07:12:00Z'), timeZone)).toBe(time);
  });
});

describe('scheduled target note', () => {
  const hours = { unit: 'hours', unitSingular: 'hour' };

  it('names the next target and its start', () => {
    expect(
      scheduledTargetNote(
        { target: { period: 'week', amount: '16' }, start: '2026-11-23' },
        hours,
        'Monday',
      ),
    ).toBe('From Monday: 16 hours per week');
  });

  it('notes a removed target', () => {
    expect(scheduledTargetNote({ target: null, start: '2026-11-23' }, hours, 'Monday')).toBe(
      'No target from Monday',
    );
  });
});

describe('record button', () => {
  const board: Board = {
    id: 'study',
    name: 'Study',
    unit: 'hours',
    unitSingular: 'hour',
    clickAmount: '1',
    color: 'teal',
    version: 1n,
    archived: false,
    target: null,
    scheduledTarget: null,
    totalLabel: '0',
    entryCount: 0,
    days: [],
  };

  it('names the board and today', () => {
    expect(recordActionLabel(board, '2026-11-19', '2026-11-19')).toBe('Add 1 hour to Study today');
    expect(recordButtonText(board)).toBe('Add 1 hour');
  });

  it('names the day for an earlier day', () => {
    expect(recordActionLabel(board, '2026-11-16', '2026-11-19')).toBe(
      'Add 1 hour to Study on Monday, 16 November',
    );
  });
});

describe('name hint', () => {
  it('states the rule and counts near the limit', () => {
    expect(nameHint('Running', 60)).toBe('Letters, numbers and spaces, up to 60 characters');
    expect(nameHint('a'.repeat(46), 60)).toBe('46 of 60 characters');
    expect(nameHint('a'.repeat(61), 60)).toBe('61 of 60 characters');
  });
});

describe('grouped amount', () => {
  it.each([
    ['0', '0'],
    ['999', '999'],
    ['1000', '1,000'],
    ['200000', '200,000'],
    ['1234567.25', '1,234,567.25'],
    ['0.375', '0.375'],
  ])('shows %s as %s', (amount, shown) => {
    expect(groupedAmount(amount)).toBe(shown);
  });

  it('groups the amount and keeps the unit form', () => {
    expect(amountLabel('10000', units)).toBe('10,000 sessions');
    expect(amountLabel('1', units)).toBe('1 session');
  });
});
