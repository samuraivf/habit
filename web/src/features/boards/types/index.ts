import type { z } from 'zod';

import type {
  boardSchema,
  clickAmountSchema,
  entrySchema,
  renameSchema,
  targetSchema,
} from '../schemas';

export type BoardColor = 'teal' | 'blue' | 'violet' | 'rose' | 'amber' | 'green';

export type Period = 'day' | 'week' | 'month' | 'year';

export type BoardView = 'active' | 'archived';

export type Intensity = 0 | 1 | 2 | 3 | 4 | 5;

export type WeekStart = 'monday' | 'sunday' | 'saturday';

export type WorkspaceCalendar = {
  today: string;
  timeZone: string;
  weekStart: WeekStart;
};

export type Units = {
  unit: string;
  unitSingular: string;
};

export type ProgressDay = {
  date: string;
  amountLabel: string;
  entryCount: number;
  intensity: Intensity;
};

export type Target = {
  period: Period;
  amount: string;
};

export type ScheduledTarget = {
  target: Target | null;
  start: string;
};

export type Board = Units & {
  id: string;
  name: string;
  clickAmount: string;
  color: BoardColor;
  version: bigint;
  archived: boolean;
  target: Target | null;
  scheduledTarget: ScheduledTarget | null;
  totalLabel: string;
  entryCount: number;
  days: readonly ProgressDay[];
};

export type TargetProgress = {
  target: Target;
  percent: number;
  met: boolean;
};

export type PeriodTotal = {
  start: string;
  end: string;
  totalLabel: string;
  entryCount: number;
  progress: TargetProgress | null;
};

export type PeriodSummary = {
  period: Period;
  current: PeriodTotal;
  previous: PeriodTotal;
};

export type Entry = {
  id: string;
  amount: string;
  date: string;
  recordedAt: Date | null;
  version: bigint;
};

export type BoardInput = z.infer<typeof boardSchema>;

export type RenameInput = z.infer<typeof renameSchema>;

export type ClickAmountInput = z.infer<ReturnType<typeof clickAmountSchema>>;

export type TargetInput = z.infer<ReturnType<typeof targetSchema>>;

export type EntryInput = z.infer<ReturnType<typeof entrySchema>>;

export type DaySelection = {
  board: Board;
  date: string;
};

export type RecordingAttempt = {
  board: Board;
  date: string;
  requestId: string;
};

export type RecordingFailure =
  | { kind: 'invalid-date' }
  | { kind: 'board-unavailable' }
  | { kind: 'recording-removed' }
  | { kind: 'unconfirmed' };

export type RecordingFailureKind = RecordingFailure['kind'];

export type RecordingState =
  | { status: 'idle' }
  | { status: 'pending'; attempt: RecordingAttempt }
  | { status: 'recorded'; attempt: RecordingAttempt }
  | { status: 'failed'; attempt: RecordingAttempt; failure: RecordingFailure };

export type RecordingOutcome = Exclude<RecordingState, { status: 'idle' }>;
