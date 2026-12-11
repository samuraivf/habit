import { describe, expect, it } from 'vitest';

import {
  amountProblem,
  amountRule,
  amountText,
  amountValue,
  canAdd,
  dayRoom,
  entryRule,
  customUnitItem,
  customUnitText,
  periodLimits,
  unitLimits,
  unitMatch,
  unitsOf,
} from '@/features/boards/utils/units';

const hours = unitLimits('hours');
const sessions = unitLimits('sessions');

describe('units', () => {
  it('uses the preset singular and the word itself for a custom unit', () => {
    expect(unitsOf('glasses')).toStrictEqual({ unit: 'glasses', unitSingular: 'glass' });
    expect(unitsOf('flights')).toStrictEqual({ unit: 'flights', unitSingular: 'flight' });
    expect(unitsOf('stories')).toStrictEqual({ unit: 'stories', unitSingular: 'story' });
    expect(unitsOf('ukulele')).toStrictEqual({ unit: 'ukulele', unitSingular: 'ukulele' });
    expect(unitsOf('class')).toStrictEqual({ unit: 'class', unitSingular: 'class' });
  });

  it.each([
    ['calories', 'calorie'],
    ['movies', 'movie'],
    ['cookies', 'cookie'],
    ['stories', 'story'],
    ['berries', 'berry'],
    ['inches', 'inch'],
    ['boxes', 'box'],
    ['dishes', 'dish'],
    ['classes', 'class'],
    ['cigarettes', 'cigarette'],
    ['series', 'series'],
    ['kg', 'kg'],
  ])('derives the singular of %j as %j', (unit, singular) => {
    expect(unitsOf(unit).unitSingular).toBe(singular);
  });

  it('maps a typed singular to its listed unit', () => {
    expect(unitsOf('hour')).toStrictEqual({ unit: 'hours', unitSingular: 'hour' });
    expect(unitLimits('hour')).toStrictEqual(unitLimits('hours'));
  });

  it('gives a custom unit the general limits', () => {
    expect(unitLimits('flights')).toStrictEqual({ decimals: 2, dayMax: 10_000 });
  });

  it.each([
    ['Push-ups!', 'pushups'],
    ['  laps 2 ', 'laps'],
    ['Вправи', 'вправи'],
    ['x'.repeat(20), 'x'.repeat(16)],
  ])('keeps only letters of %j', (typed, kept) => {
    expect(customUnitText(typed)).toBe(kept);
  });

  it('scales the largest amount with the period', () => {
    expect(periodLimits(hours, 'week')).toStrictEqual({ decimals: 2, dayMax: 168 });
    expect(periodLimits(hours, 'year')).toStrictEqual({ decimals: 2, dayMax: 8784 });
  });
});

describe('unit search', () => {
  it('ranks a preset that starts with the search above the custom unit', () => {
    expect(unitMatch('hours', 'hou')).toBeGreaterThan(unitMatch(customUnitItem, 'hou'));
    expect(unitMatch('glasses', 'gla', ['glass'])).toBe(1);
    expect(unitMatch('steps', 'ep')).toBe(0.5);
    expect(unitMatch('hours', 'km')).toBe(0);
  });
});

describe('amount typing', () => {
  it.each([
    ['250', hours, '250'],
    ['1,5', hours, '1,5'],
    ['10,000', unitLimits('steps'), '10,000'],
    ['1,234,567.5', hours, '1,234,567.5'],
    ['1.2,5', hours, '1.25'],
    ['1.2.3', hours, '1.23'],
    ['.5', hours, '0.5'],
    ['007', hours, '7'],
    ['1.999', hours, '1.99'],
    ['abc', hours, ''],
    ['-3', hours, '3'],
    ['2.5', sessions, '2.5'],
    ['2.5555', sessions, '2.555'],
  ])('turns %j into %j', (typed, limits, kept) => {
    expect(amountText(typed, limits)).toBe(kept);
  });
});

describe('amount reading', () => {
  function typed(keys: string, limits: typeof hours): string {
    let text = '';

    for (const key of keys) {
      text = amountText(text + key, limits);
    }

    return amountValue(text);
  }

  it.each([
    ['10,000', unitLimits('steps'), '10000'],
    ['1,500', unitLimits('flights'), '1500'],
    ['1,234,567.5', hours, '1234567.5'],
    ['1,5', hours, '1.5'],
    ['0,25', hours, '0.25'],
    [',5', hours, '0.5'],
    ['1,50', hours, '1.50'],
    ['12', hours, '12'],
    ['2.', hours, '2'],
    ['1,', hours, '1'],
    ['1,500.', unitLimits('steps'), '1500'],
  ])('reads %j typed key by key as %j', (keys, limits, value) => {
    expect(typed(keys, limits)).toBe(value);
  });

  it('reports commas it cannot read', () => {
    expect(amountProblem(amountValue('1,23,4'), hours)).toBe('format');
  });
});

describe('amount checks', () => {
  it.each([
    ['', 'empty'],
    ['0', 'zero'],
    ['0.', 'zero'],
    ['1.234', 'decimals'],
    ['24.01', 'too-large'],
    ['24', null],
    ['0.25', null],
  ] as const)('reports %j as %j', (amount, problem) => {
    expect(amountProblem(amount, hours)).toBe(problem);
  });

  it('states the rule for each kind of unit', () => {
    expect(amountRule(hours, unitsOf('hours'))).toBe('Up to 24 hours, 2 decimals');
    expect(amountRule(sessions, unitsOf('sessions'), ' a day')).toBe(
      'Whole numbers up to 100 sessions a day',
    );
  });

  it('leaves an entry the room the other entries do not use', () => {
    expect(dayRoom('20', '2', hours)).toBe('6');
    expect(dayRoom('30', '1', hours)).toBe('0');
    expect(entryRule('6', hours, unitsOf('hours'))).toBe('Up to 6 hours for this day, 2 decimals');
  });

  it('stops a tap that would pass the day limit', () => {
    expect(canAdd('23', '0', '1', hours)).toBe(true);
    expect(canAdd('23.5', '0', '1', hours)).toBe(false);
    expect(canAdd('22', '1', '1', hours)).toBe(true);
    expect(canAdd('23', '1', '1', hours)).toBe(false);
  });
});
