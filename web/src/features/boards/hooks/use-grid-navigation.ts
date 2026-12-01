import { useState } from 'react';
import type { KeyboardEvent } from 'react';

import { addDays } from '@/utils/calendar';

import { gridStep } from '../utils/grid-keys';

export function useGridNavigation(start: string, today: string, selected: string | null) {
  const [focused, setFocused] = useState<string | null>(null);
  const shown = (date: string | null) => date !== null && date >= start && date <= today;
  const current = [focused, selected].find((date) => shown(date)) ?? today;

  return {
    tabIndex: (date: string) => (date === current ? 0 : -1),
    focus: setFocused,
    move: (event: KeyboardEvent<HTMLElement>) => {
      const step = gridStep(event.key);

      if (step === null) {
        return;
      }

      const target = event.currentTarget
        .closest('[data-day-grid]')
        ?.querySelector<HTMLButtonElement>(`[data-date="${addDays(current, step)}"]`);

      event.preventDefault();

      if (target && !target.disabled) {
        target.focus();
      }
    },
  };
}
