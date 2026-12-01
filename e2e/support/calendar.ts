import type { Page } from '@playwright/test';

const names = {
  weekday: new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' }),
  shortWeekday: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }),
  month: new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }),
  shortMonth: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }),
};

export async function today(page: Page): Promise<string> {
  return page.evaluate(() => new Date().toLocaleDateString('en-CA'));
}

export function addDays(date: string, days: number): string {
  const moved = calendarDate(date);

  moved.setUTCDate(moved.getUTCDate() + days);

  return moved.toISOString().slice(0, 10);
}

export function weekStart(date: string, firstDay: 'monday' | 'sunday' = 'monday'): string {
  const weekday = calendarDate(date).getUTCDay();
  const offset = firstDay === 'monday' ? (weekday + 6) % 7 : weekday;

  return addDays(date, -offset);
}

export function dayName(date: string, current: string): string {
  const day = calendarDate(date);
  const label = `${names.weekday.format(day)}, ${String(day.getUTCDate())} ${names.month.format(day)}`;

  return withYear(label, date, current);
}

export function shortDayName(date: string, current: string): string {
  const day = calendarDate(date);
  const label = `${names.shortWeekday.format(day)} ${String(day.getUTCDate())} ${names.shortMonth.format(day)}`;

  return withYear(label, date, current);
}

function calendarDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function withYear(label: string, date: string, current: string): string {
  return date.slice(0, 4) === current.slice(0, 4) ? label : `${label} ${date.slice(0, 4)}`;
}
