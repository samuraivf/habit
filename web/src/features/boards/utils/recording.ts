import type { RecordingOutcome, RecordingState } from '../types';
import { formatThousandths, toThousandths } from './amount';

export function recordingSummary(outcomes: readonly RecordingOutcome[]): RecordingState {
  const failed = outcomes.findLast((outcome) => outcome.status === 'failed');

  if (failed) {
    return failed;
  }

  return outcomes.findLast((outcome) => outcome.status === 'recorded') ?? { status: 'idle' };
}

export function withOutcome(
  outcomes: readonly RecordingOutcome[],
  outcome: RecordingOutcome,
): RecordingOutcome[] {
  const kept = outcomes.filter(
    (other) =>
      other.attempt.requestId !== outcome.attempt.requestId &&
      !(outcome.status !== 'pending' && other.status === 'recorded'),
  );

  return [...kept, outcome];
}

export function savingAmount(
  outcomes: readonly RecordingOutcome[],
  boardId: string,
  date: string,
): string {
  const saving = outcomes
    .filter(
      ({ status, attempt }) =>
        status === 'pending' && attempt.board.id === boardId && attempt.date === date,
    )
    .reduce((total, { attempt }) => total + toThousandths(attempt.board.clickAmount), 0n);

  return formatThousandths(saving);
}

export function isRecordingBlocked(
  outcomes: readonly RecordingOutcome[],
  boardId: string,
): boolean {
  return outcomes.some(
    (outcome) =>
      outcome.status === 'failed' &&
      outcome.failure.kind === 'board-unavailable' &&
      outcome.attempt.board.id === boardId,
  );
}
