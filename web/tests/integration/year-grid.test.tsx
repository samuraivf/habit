import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';

import { YearGrid } from '@/features/boards/components/year-grid';
import type { WeekStart } from '@/features/boards/types';
import { progressGrid } from '@/features/boards/utils/progress';
import { addDays } from '@/utils/calendar';

const units = { unit: 'hours', unitSingular: 'hour' };
const year = Array.from({ length: 366 }, (_, index) => addDays('2026-01-01', index));
const todays = [...year.filter((date) => date.endsWith('-01')), '2026-11-18', '2026-11-25'];
const weekStarts: readonly WeekStart[] = ['monday', 'sunday', 'saturday'];

const cases = weekStarts.flatMap((weekStart) => todays.map((today) => ({ today, weekStart })));

describe('year grid', () => {
  it.each(cases)(
    'keeps month labels inside the grid and apart on $today with weeks from $weekStart',
    async ({ today, weekStart }) => {
      await page.viewport(1280, 900);

      const { container } = await render(
        <div style={{ width: 561 }}>
          <YearGrid
            name="Study"
            calendar={{ today, timeZone: 'UTC', weekStart }}
            units={units}
            days={[]}
            selected={null}
            readOnly={false}
            onSelect={vi.fn<(date: string) => void>()}
          />
        </div>,
      );

      const grid = page.getByRole('group').element().getBoundingClientRect();
      const { weeks } = progressGrid(today, weekStart, units, []);
      const expected = weeks.map((week) => week.monthLabel).filter(Boolean);

      const labels = [...container.querySelectorAll('[aria-hidden] span > span')].filter(
        (label) => label.textContent !== '',
      );
      const boxes = labels.map((label) => label.getBoundingClientRect());

      expect(labels.map((label) => label.textContent)).toStrictEqual(expected);
      expect(Math.min(...boxes.map((box) => box.left))).toBeGreaterThanOrEqual(grid.left - 0.5);
      expect(Math.max(...boxes.map((box) => box.right))).toBeLessThanOrEqual(grid.right + 0.5);

      const gaps = boxes.slice(1).map((box, index) => box.left - Number(boxes[index]?.right));

      expect(Math.min(...gaps)).toBeGreaterThan(0);

      const firstLabelWeek = weeks.findIndex((week) => week.monthLabel !== '');
      const firstLabelColumn = Number(labels[0]?.parentElement?.getBoundingClientRect().left);
      const cells = page.getByRole('group').getByRole('button');
      const column = cells
        .nth(firstLabelWeek * 7)
        .element()
        .getBoundingClientRect().left;

      expect(Math.abs(firstLabelColumn - column)).toBeLessThan(0.5);
    },
  );
});
