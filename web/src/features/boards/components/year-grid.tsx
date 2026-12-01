import { cn } from 'cn';

import { useGridNavigation } from '../hooks/use-grid-navigation';
import type { ProgressDay, Units, WorkspaceCalendar } from '../types';
import { intensityClasses } from '../utils/intensity';
import { historyStart, progressGrid } from '../utils/progress';

type YearGridProps = {
  name: string;
  calendar: WorkspaceCalendar;
  units: Units;
  days: readonly ProgressDay[];
  selected: string | null;
  readOnly: boolean;
  onSelect: (date: string) => void;
};

export function YearGrid({
  name,
  calendar,
  units,
  days,
  selected,
  readOnly,
  onSelect,
}: YearGridProps) {
  const grid = progressGrid(calendar.today, calendar.weekStart, units, days);
  const navigation = useGridNavigation(
    historyStart(calendar.today, calendar.weekStart),
    calendar.today,
    selected,
  );

  return (
    <div className="@container flex min-w-0 flex-col gap-3">
      <div className="-mx-1.5 overflow-x-auto overscroll-x-contain px-1.5 pb-1.5 [direction:rtl]">
        <div
          className={cn(
            'inline-flex flex-col gap-1 [direction:ltr] [--c:13px] sm:[--c:clamp(7px,calc((100cqw-var(--w)-3px)/53-3px),19px)] [--g:3px] [--w:--spacing(7)]',
            readOnly && 'opacity-80 saturate-[.35]',
          )}
        >
          <div aria-hidden="true" className="ml-[calc(var(--w)+var(--g))] flex h-3.5 gap-(--g)">
            {grid.weeks.map((week, index) => (
              <span
                key={week.start}
                className="text-muted-foreground ty-caption w-(--c) flex-none leading-3.5 whitespace-nowrap"
              >
                <span
                  className="block w-max"
                  style={{
                    transform: `translateX(min(0px, ${String(grid.weeks.length - index)} * (var(--c) + var(--g)) - var(--g) - 100%))`,
                  }}
                >
                  {week.monthLabel}
                </span>
              </span>
            ))}
          </div>

          <div className="flex gap-(--g)">
            <div
              aria-hidden="true"
              className="text-muted-foreground ty-axis flex w-(--w) flex-none flex-col gap-(--g)"
            >
              {grid.dayLabels.map((label, index) => (
                <span key={`${label}-${String(index)}`} className="h-(--c) leading-(--c)">
                  {label}
                </span>
              ))}
            </div>

            <fieldset
              data-day-grid
              aria-label={`${name}: the last 12 months, one square per day. Use the arrow keys to move between days.`}
              className="m-0 flex min-w-0 gap-(--g) border-0 p-0"
            >
              {grid.weeks.map((week) => (
                <div key={week.start} className="flex flex-col gap-(--g)">
                  {week.cells.map((cell) => (
                    <button
                      key={cell.date}
                      type="button"
                      data-date={cell.date}
                      tabIndex={navigation.tabIndex(cell.date)}
                      disabled={cell.future}
                      aria-label={cell.label}
                      aria-pressed={cell.date === selected}
                      title={cell.label}
                      onKeyDown={navigation.move}
                      onFocus={() => {
                        navigation.focus(cell.date);
                      }}
                      onClick={() => {
                        onSelect(cell.date);
                      }}
                      className={cn(
                        'block size-(--c) rounded-cell hover:shadow-cell-hover focus-visible:relative focus-visible:z-10',
                        cell.future
                          ? 'shadow-cell-future hover:shadow-cell-future bg-transparent'
                          : intensityClasses[cell.intensity],
                        cell.date === selected && 'shadow-cell-selected hover:shadow-cell-selected',
                      )}
                    />
                  ))}
                </div>
              ))}
            </fieldset>
          </div>
        </div>
      </div>

      <div className="text-muted-foreground ty-xs flex flex-wrap items-center gap-3">
        <span>
          {readOnly
            ? 'Select a day to see its entries'
            : 'Select a day to see or correct its entries'}
        </span>
        <Legend />
      </div>
    </div>
  );
}

const legendLevels = [0, 1, 2, 3, 4, 5] as const;

function Legend() {
  return (
    <span aria-hidden="true" className="ty-caption ml-auto flex items-center gap-[3px]">
      <span className="mr-1">Less</span>
      {legendLevels.map((level) => (
        <span
          key={level}
          className={cn('rounded-cell size-2.5 [--c:10px]', intensityClasses[level])}
        />
      ))}
      <span className="ml-1">More</span>
    </span>
  );
}
