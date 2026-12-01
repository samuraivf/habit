import { Code, ConnectError } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';

import { recordingFailure, recordingFailureMessage } from '@/features/boards/errors';
import type { Board, RecordingFailureKind, RecordingOutcome } from '@/features/boards/types';
import {
  savingAmount,
  isRecordingBlocked,
  recordingSummary,
  withOutcome,
} from '@/features/boards/utils/recording';

const board: Board = {
  id: 'study',
  name: 'Study',
  unit: 'hours',
  unitSingular: 'hour',
  clickAmount: '1',
  color: 'teal',
  version: 1n,
  archived: false,
  target: null,
  scheduledTarget: null,
  totalLabel: '0',
  entryCount: 0,
  days: [],
};

const attempt = { board, date: '2026-11-16', requestId: 'request' };

function failed(kind: RecordingFailureKind, failedAttempt = attempt): RecordingOutcome {
  return { status: 'failed', attempt: failedAttempt, failure: { kind } };
}

describe('recording failures', () => {
  it.each([
    [new ConnectError('day', Code.InvalidArgument), 'invalid-date'],
    [new ConnectError('archived', Code.FailedPrecondition), 'board-unavailable'],
    [new ConnectError('gone', Code.NotFound), 'recording-removed'],
    [new ConnectError('offline', Code.Unavailable), 'unconfirmed'],
    [new TypeError('fetch failed'), 'unconfirmed'],
  ])('classifies %s', (failure, kind) => {
    expect(recordingFailure(failure).kind).toBe(kind);
  });

  it('explains each failure', () => {
    const context = { amount: '+1 hour', board: 'Study', day: 'Mon 16 Nov' };

    expect(recordingFailureMessage({ kind: 'invalid-date' }, context)).toBe(
      "Mon 16 Nov can't be recorded. Choose today or an earlier day.",
    );
    expect(recordingFailureMessage({ kind: 'board-unavailable' }, context)).toBe(
      'Study was archived or removed on another device. Refresh to see your current boards.',
    );
    expect(recordingFailureMessage({ kind: 'recording-removed' }, context)).toBe(
      "+1 hour on Study was saved and then removed on another device, so it wasn't added again.",
    );
    expect(recordingFailureMessage({ kind: 'unconfirmed' }, context)).toBe(
      "+1 hour on Study for Mon 16 Nov isn't confirmed yet. Try again: it won't be counted twice.",
    );
  });
});

const second = { board, date: '2026-11-15', requestId: 'second' };

describe('recording outcomes', () => {
  it('shows the latest failure first, then the latest recorded click', () => {
    const pending: RecordingOutcome = { status: 'pending', attempt: second };
    const recorded: RecordingOutcome = { status: 'recorded', attempt };

    expect(recordingSummary([])).toStrictEqual({ status: 'idle' });
    expect(recordingSummary([recorded, pending])).toBe(recorded);
    expect(recordingSummary([pending])).toStrictEqual({ status: 'idle' });
    expect(recordingSummary([failed('unconfirmed'), pending])).toStrictEqual(failed('unconfirmed'));
    expect(recordingSummary([recorded])).toBe(recorded);
  });

  it('replaces the outcome of the same click and keeps one recorded notice', () => {
    const first: RecordingOutcome = { status: 'recorded', attempt };
    const pending: RecordingOutcome = { status: 'pending', attempt: second };
    const recorded: RecordingOutcome = { status: 'recorded', attempt: second };

    expect(withOutcome([first, pending], recorded)).toStrictEqual([recorded]);
    expect(withOutcome([first, pending], failed('unconfirmed', second))).toStrictEqual([
      failed('unconfirmed', second),
    ]);
    expect(withOutcome([failed('unconfirmed')], { status: 'pending', attempt })).toStrictEqual([
      { status: 'pending', attempt },
    ]);
  });

  it('adds up the clicks of a day that are still saving', () => {
    const outcomes: RecordingOutcome[] = [
      { status: 'pending', attempt: second },
      { status: 'pending', attempt: { ...second, requestId: 'third' } },
      { status: 'recorded', attempt: { ...second, requestId: 'fourth' } },
    ];

    expect(savingAmount(outcomes, 'study', '2026-11-15')).toBe('2');
    expect(savingAmount(outcomes, 'study', '2026-11-16')).toBe('0');
    expect(savingAmount(outcomes, 'other', '2026-11-15')).toBe('0');
  });

  it.each<[RecordingFailureKind, string, boolean]>([
    ['board-unavailable', 'study', true],
    ['board-unavailable', 'other', false],
    ['unconfirmed', 'study', false],
    ['recording-removed', 'study', false],
    ['invalid-date', 'study', false],
  ])('a %s failure blocks board %s: %s', (kind, boardId, blocked) => {
    expect(isRecordingBlocked([failed(kind)], boardId)).toBe(blocked);
  });
});
