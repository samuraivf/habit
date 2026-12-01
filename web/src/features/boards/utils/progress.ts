import { addDays, calendarDate, shortDate } from '@/utils/calendar';

import type { Board, Intensity, ProgressDay, Units, WeekStart } from '../types';
import { amountLabel, entryCountLabel } from './labels';

export const historyWeeks = 53;

export type GridCell = {
  date: string;
  label: string;
  intensity: Intensity;
  future: boolean;
  today: boolean;
};

export type GridWeek = {
  start: string;
  monthLabel: string;
  cells: readonly GridCell[];
};

export type ProgressGrid = {
  dayLabels: readonly string[];
  weeks: readonly GridWeek[];
};

const monthLabelWeeks = 3;

const weekStartDays = {
  sunday: 0,
  monday: 1,
  saturday: 6,
} as const satisfies Record<WeekStart, number>;

const monthName = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
const weekdayName = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' });

export function startOfWeek(date: string, weekStart: WeekStart): string {
  const offset = (calendarDate(date).getUTCDay() - weekStartDays[weekStart] + 7) % 7;

  return addDays(date, -offset);
}

export function historyStart(today: string, weekStart: WeekStart): string {
  return addDays(startOfWeek(today, weekStart), -(historyWeeks - 1) * 7);
}

export function recordedDay(board: Board, date: string): ProgressDay | undefined {
  return board.days.find((day) => day.date === date);
}

export function progressIntensity(amount: bigint, busiest: bigint): Intensity {
  if (amount <= 0n) {
    return 0;
  }

  if (busiest < amount) {
    throw new RangeError('The busiest day must hold at least the given amount.');
  }

  const level = Number((amount * 5n + busiest - 1n) / busiest);

  if (!isIntensity(level)) {
    throw new RangeError(`Intensity ${String(level)} is outside 0 to 5.`);
  }

  return level;
}

function isIntensity(value: number): value is Intensity {
  return Number.isInteger(value) && value >= 0 && value <= 5;
}

export function progressGrid(
  today: string,
  weekStart: WeekStart,
  units: Units,
  days: readonly ProgressDay[],
): ProgressGrid {
  const start = historyStart(today, weekStart);
  const recorded = new Map(days.map((day) => [day.date, day]));

  return {
    dayLabels: Array.from({ length: 7 }, (_, index) =>
      index % 2 === 0 ? weekdayName.format(calendarDate(addDays(start, index))) : '',
    ),
    weeks: Array.from({ length: historyWeeks }, (_, week) => {
      const weekStartDate = addDays(start, week * 7);

      return {
        start: weekStartDate,
        monthLabel: monthLabel(start, week),
        cells: Array.from({ length: 7 }, (_day, index) =>
          gridCell(addDays(weekStartDate, index), today, units, recorded),
        ),
      };
    }),
  };
}

function monthLabel(start: string, week: number): string {
  const month = monthEnding(start, week);
  const labelled =
    week === 0
      ? month === monthEnding(start, monthLabelWeeks - 1)
      : month !== monthEnding(start, week - 1);

  return labelled ? month : '';
}

function monthEnding(start: string, week: number): string {
  return monthName.format(calendarDate(addDays(start, week * 7 + 6)));
}

function gridCell(
  date: string,
  today: string,
  units: Units,
  recorded: ReadonlyMap<string, ProgressDay>,
): GridCell {
  const day = recorded.get(date);
  const name = shortDate(date, today);

  if (date > today) {
    return { date, label: `${name}, future`, intensity: 0, future: true, today: false };
  }

  const summary = day
    ? `${amountLabel(day.amountLabel, units)}, ${entryCountLabel(day.entryCount)}`
    : 'nothing recorded';

  return {
    date,
    label: `${name}: ${summary}`,
    intensity: day?.intensity ?? 0,
    future: false,
    today: date === today,
  };
}
