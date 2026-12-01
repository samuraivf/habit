import { displayDate } from '@/utils/calendar';

import type { Board, ScheduledTarget, Units } from '../types';

export const archivedBoardsNote =
  'Archived boards keep their full history. They’re read-only until you restore them.';

export function entryCountLabel(count: number): string {
  return `${String(count)} ${count === 1 ? 'entry' : 'entries'}`;
}

export function unitFor(amount: string, units: Units): string {
  return amount === '1' ? units.unitSingular : units.unit;
}

export function amountLabel(amount: string, units: Units): string {
  return `${groupedAmount(amount)} ${unitFor(amount, units)}`;
}

export function groupedAmount(amount: string): string {
  const [whole = '', fraction] = amount.split('.');
  const grouped = whole.replaceAll(/\B(?=(?:\d{3})+$)/gu, ',');

  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

export function clickAmountLabel(board: Board): string {
  return `+${amountLabel(board.clickAmount, board)}`;
}

export function recordActionLabel(board: Board, date: string, today: string): string {
  const action = `Add ${amountLabel(board.clickAmount, board)} to ${board.name}`;

  return date === today ? `${action} today` : `${action} on ${displayDate(date, today)}`;
}

export function recordButtonText(board: Board): string {
  return `Add ${amountLabel(board.clickAmount, board)}`;
}

export function activeDaysLabel(count: number): string {
  return `${String(count)} active ${count === 1 ? 'day' : 'days'}`;
}

export function dayEntriesLabel(count: number, isToday: boolean): string {
  if (count > 0) {
    return entryCountLabel(count);
  }

  return isToday ? 'no entries yet' : 'no entries';
}

export function entryTime(recordedAt: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(recordedAt);
}

export function scheduledTargetNote(
  scheduled: ScheduledTarget,
  units: Units,
  start: string,
): string {
  return scheduled.target
    ? `From ${start}: ${amountLabel(scheduled.target.amount, units)} per ${scheduled.target.period}`
    : `No target from ${start}`;
}

export function nameHint(name: string, max: number): string {
  return name.length > max - 15
    ? `${String(name.length)} of ${String(max)} characters`
    : `Letters, numbers and spaces, up to ${String(max)} characters`;
}
