import { describe, expect, it } from 'vitest';

import { boardSchema, entrySchema, renameSchema, targetSchema } from '@/features/boards/schemas';

const board = {
  name: 'Study',
  unit: 'hours',
  clickAmount: '0.5',
  color: 'teal',
};

const hours = { unit: 'hours', unitSingular: 'hour' };

function boardIssue(change: Partial<Record<keyof typeof board, string>>) {
  return boardSchema.safeParse({ ...board, ...change }).error?.issues[0]?.message;
}

function targetIssue(period: string, amount: string) {
  return targetSchema(hours).safeParse({ period, amount, applyToCurrentPeriod: false }).error
    ?.issues[0];
}

function entryIssue(amount: string, room = '24') {
  return entrySchema(hours, room).safeParse({ amount }).error?.issues[0]?.message;
}

describe('board input', () => {
  it('accepts a board and trims its text', () => {
    expect(boardSchema.parse({ ...board, name: ' Study ', unit: ' hours ' })).toMatchObject({
      name: 'Study',
      unit: 'hours',
    });
  });

  it('collapses repeated spaces inside a name', () => {
    expect(boardSchema.parse({ ...board, name: 'Study   hard' }).name).toBe('Study hard');
  });

  it.each([
    'Guitar (classical)',
    'Rock & roll',
    'C++',
    "Kid's reading",
    'Вправи',
    '5k runs',
    'पढ़ना',
    'Cafe\u0301 visits',
  ])('accepts the name %j', (name) => {
    expect(boardIssue({ name })).toBeUndefined();
  });

  it.each(['घंटे', 'ชั่วโมง', 'கிலோமீட்டர்', 'flights'])('accepts the custom unit %j', (unit) => {
    expect(boardIssue({ unit, clickAmount: '1' })).toBeUndefined();
  });

  it.each([
    [{ name: '' }, 'Give the board a name.'],
    [{ name: 'x'.repeat(61) }, 'Use 60 characters or fewer.'],
    [{ name: '-Study' }, 'Start with a letter or number.'],
    [{ name: 'Study <3' }, "Use letters, numbers, spaces and - ' & . , ( ) +"],
    [{ unit: ' ' }, 'Choose a unit.'],
    [{ unit: 'x'.repeat(17) }, 'Use 16 letters or fewer.'],
    [{ unit: 'hours!' }, 'Use letters only, as one word.'],
    [{ unit: 'pages read' }, 'Use letters only, as one word.'],
    [{ unit: '\u0301hours' }, 'Use letters only, as one word.'],
    [{ clickAmount: '' }, 'Enter an amount.'],
    [{ clickAmount: 'abc' }, 'Enter an amount.'],
    [{ clickAmount: '1.234' }, 'Use up to 2 decimals.'],
    [{ clickAmount: '25' }, 'Use at most 24 hours.'],
    [{ unit: 'sessions', clickAmount: '1.5' }, 'Use a whole number.'],
    [{ unit: 'sessions', clickAmount: '101' }, 'Use at most 100 sessions.'],
    [{ unit: 'flights', clickAmount: '10001' }, 'Use at most 10,000 flights.'],
    [{ clickAmount: '0' }, 'Use an amount above 0.'],
    [{ clickAmount: '0.00' }, 'Use an amount above 0.'],
  ])('rejects %j', (change, message) => {
    expect(boardIssue(change)).toBe(message);
  });
});

describe('rename input', () => {
  it('uses the board name rules', () => {
    expect(renameSchema.safeParse({ name: '' }).error?.issues[0]?.message).toBe(
      'Give the board a name.',
    );
  });
});

describe('target input', () => {
  it('accepts a positive amount for a period', () => {
    expect(targetIssue('week', '2.5')).toBeUndefined();
  });

  it('scales the largest amount with the period', () => {
    expect(targetIssue('day', '24')).toBeUndefined();
    expect(targetIssue('week', '168')).toBeUndefined();
  });

  it.each([
    ['', 'Enter an amount.'],
    ['0', 'Use an amount above 0.'],
    ['169', 'Use at most 168 hours a week.'],
  ])('rejects the amount %j for a period', (amount, message) => {
    expect(targetIssue('week', amount)).toMatchObject({ path: ['amount'], message });
  });

  it('rejects an unknown period', () => {
    expect(targetIssue('fortnight', '1')?.path).toStrictEqual(['period']);
  });
});

describe('entry input', () => {
  it('accepts a positive amount', () => {
    expect(entryIssue('1.5')).toBeUndefined();
  });

  it.each([
    ['0', 'Use an amount above 0.'],
    ['24.5', 'Use at most 24 hours for this day.'],
  ])('rejects %j', (amount, message) => {
    expect(entryIssue(amount)).toBe(message);
  });

  it('keeps the day within its maximum with the other entries', () => {
    expect(entryIssue('3.5', '3.5')).toBeUndefined();
    expect(entryIssue('4', '3.5')).toBe('Use at most 3.5 hours for this day.');
    expect(entryIssue('2', '1')).toBe('Use at most 1 hour for this day.');
  });
});
