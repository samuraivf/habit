import { DayOfWeek } from '@/gen/google/type/dayofweek_pb';

import type { Weekday } from '../types';

const messages = {
  monday: DayOfWeek.MONDAY,
  sunday: DayOfWeek.SUNDAY,
  saturday: DayOfWeek.SATURDAY,
} as const satisfies Record<Weekday, DayOfWeek>;

export const weekStartOptions = [
  { value: 'monday', label: 'Monday' },
  { value: 'sunday', label: 'Sunday' },
  { value: 'saturday', label: 'Saturday' },
] as const satisfies readonly { value: Weekday; label: string }[];

export function fromDayOfWeek(value: DayOfWeek): Weekday {
  return weekStartOptions.find((option) => messages[option.value] === value)?.value ?? 'monday';
}

export function toDayOfWeek(day: Weekday): DayOfWeek {
  return messages[day];
}
