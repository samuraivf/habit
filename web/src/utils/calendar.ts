import { create } from '@bufbuild/protobuf';

import { DateSchema } from '@/gen/google/type/date_pb';
import type { Date as CalendarDate } from '@/gen/google/type/date_pb';

const dayLength = 86_400_000;

export function calendarDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/u.test(value) ||
    Number.isNaN(date.valueOf()) ||
    date.getUTCFullYear() < 1 ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new RangeError(`"${value}" is not a calendar date in YYYY-MM-DD format.`);
  }

  return date;
}

export function addDays(value: string, days: number): string {
  return new Date(calendarDate(value).valueOf() + days * dayLength).toISOString().slice(0, 10);
}

const names = {
  weekday: new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' }),
  shortWeekday: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }),
  month: new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }),
  shortMonth: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }),
} as const;

export function fullDate(value: string): string {
  const date = calendarDate(value);

  return `${names.weekday.format(date)}, ${String(date.getUTCDate())} ${names.month.format(date)} ${String(date.getUTCFullYear())}`;
}

export function displayDate(value: string, today: string): string {
  const date = calendarDate(value);
  const label = `${names.weekday.format(date)}, ${String(date.getUTCDate())} ${names.month.format(date)}`;

  return withYear(label, value, today);
}

export function shortDate(value: string, today: string): string {
  const date = calendarDate(value);
  const label = `${names.shortWeekday.format(date)} ${String(date.getUTCDate())} ${names.shortMonth.format(date)}`;

  return withYear(label, value, today);
}

function withYear(label: string, value: string, today: string): string {
  return value.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${value.slice(0, 4)}`;
}

export function workspaceDate(timezone: string, now: Date): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';

  return calendarDate(`${part('year')}-${part('month')}-${part('day')}`)
    .toISOString()
    .slice(0, 10);
}

export function protoDate(value: string): CalendarDate {
  const date = calendarDate(value);

  return create(DateSchema, {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  });
}

export function isoDate(value?: CalendarDate): string {
  if (!value) {
    throw new Error('The server returned a value without a date.');
  }

  return [
    String(value.year).padStart(4, '0'),
    String(value.month).padStart(2, '0'),
    String(value.day).padStart(2, '0'),
  ].join('-');
}
