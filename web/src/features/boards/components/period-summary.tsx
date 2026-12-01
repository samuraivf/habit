import { RetryAlert } from '@/components/retry-alert';
import { Segmented } from '@/components/segmented';

import { usePeriodChoice, usePeriodSummary } from '../hooks/use-period-summary';
import type { Board, WorkspaceCalendar } from '../types';
import { amountLabel } from '../utils/labels';
import { periodLabel, periodNames, summaryPeriods } from '../utils/periods';

type PeriodSummaryProps = {
  board: Board;
  calendar: WorkspaceCalendar;
};

const options = summaryPeriods.map((period) => ({ value: period, label: periodNames[period] }));

export function PeriodSummary({ board, calendar }: PeriodSummaryProps) {
  const { period, choose } = usePeriodChoice(board);
  const summary = usePeriodSummary(board.id, period, calendar, true);

  return (
    <section
      aria-label={`Totals for ${board.name}`}
      className="flex min-w-0 flex-col justify-between gap-2"
    >
      <Segmented
        label="Period"
        value={period}
        options={options}
        onChange={choose}
        className="w-full *:flex-1"
      />

      {summary.isPending && (
        <p className="reveal-when-slow text-muted-foreground ty-sm min-h-5" aria-busy="true">
          Loading totals…
        </p>
      )}

      {summary.isError && (
        <RetryAlert
          message="Totals could not be loaded."
          action="Reload totals"
          onRetry={() => void summary.refetch()}
        />
      )}

      {summary.isSuccess && (
        <p className="text-foreground-2 ty-sm min-h-5">
          <span className="sr-only">
            {periodLabel(summary.data.period, summary.data.current.start)}:{' '}
          </span>
          <b className="text-foreground font-semibold">
            {amountLabel(summary.data.current.totalLabel, board)}
          </b>{' '}
          this {summary.data.period}
          <span className="text-muted-foreground">
            {' '}
            · {amountLabel(summary.data.previous.totalLabel, board)} last {summary.data.period}
          </span>
        </p>
      )}
    </section>
  );
}
