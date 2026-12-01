import { Period as PeriodMessage } from '@/gen/habit/v1/target_pb';
import { addDays, calendarDate, shortDate } from '@/utils/calendar';

import type { Period, Target, Units, WeekStart } from '../types';
import { amountLabel } from './labels';
import { startOfWeek } from './progress';

const messages = {
  day: PeriodMessage.DAY,
  week: PeriodMessage.WEEK,
  month: PeriodMessage.MONTH,
  year: PeriodMessage.YEAR,
} as const satisfies Record<Period, PeriodMessage>;

export const periods = ['day', 'week', 'month', 'year'] as const satisfies readonly Period[];

export const summaryPeriods = ['week', 'month', 'year'] as const satisfies readonly Period[];

export type SummaryPeriod = (typeof summaryPeriods)[number];

export const periodNames = {
  day: 'Day',
  week: 'Week',
  month: 'Month',
  year: 'Year',
} as const satisfies Record<Period, string>;

const monthYear = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export function toPeriodMessage(period: Period): PeriodMessage {
  return messages[period];
}

export function fromPeriodMessage(value: PeriodMessage): Period | null {
  return periods.find((period) => messages[period] === value) ?? null;
}

export function periodLabel(period: Period, start: string): string {
  const year = start.slice(0, 4);
  const day = `${shortDate(start, start)} ${year}`;

  switch (period) {
    case 'day': {
      return day;
    }

    case 'week': {
      return `Week of ${day}`;
    }

    case 'month': {
      return monthYear.format(calendarDate(start));
    }

    case 'year': {
      return year;
    }

    default: {
      const unknown: never = period;

      return unknown;
    }
  }
}

export function targetLabel(target: Target, units: Units): string {
  return `${amountLabel(target.amount, units)} per ${target.period}`;
}

export function nextPeriodStart(today: string, period: Period, weekStart: WeekStart): string {
  const date = calendarDate(today);

  switch (period) {
    case 'day': {
      return addDays(today, 1);
    }
    case 'week': {
      return addDays(startOfWeek(today, weekStart), 7);
    }
    case 'month': {
      return isoDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
    }
    case 'year': {
      return isoDay(Date.UTC(date.getUTCFullYear() + 1, 0, 1));
    }
    default: {
      const unknown: never = period;

      return unknown;
    }
  }
}

function isoDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}
