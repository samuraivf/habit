import { Code } from '@connectrpc/connect';

import { validationMessageOr, hasCode } from '@/lib/api-client';

import type { RecordingFailure } from '../types';

export function recordingFailure(error: unknown): RecordingFailure {
  if (hasCode(error, Code.InvalidArgument)) {
    return { kind: 'invalid-date' };
  }

  if (hasCode(error, Code.FailedPrecondition)) {
    return { kind: 'board-unavailable' };
  }

  if (hasCode(error, Code.NotFound)) {
    return { kind: 'recording-removed' };
  }

  return { kind: 'unconfirmed' };
}

export type RecordingContext = {
  amount: string;
  board: string;
  day: string;
};

export function recordingFailureMessage(
  failure: RecordingFailure,
  context: RecordingContext,
): string {
  switch (failure.kind) {
    case 'invalid-date': {
      return `${context.day} can't be recorded. Choose today or an earlier day.`;
    }
    case 'board-unavailable': {
      return `${context.board} was archived or removed on another device. Refresh to see your current boards.`;
    }
    case 'recording-removed': {
      return `${context.amount} on ${context.board} was saved and then removed on another device, so it wasn't added again.`;
    }
    case 'unconfirmed': {
      return `${context.amount} on ${context.board} for ${context.day} isn't confirmed yet. Try again: it won't be counted twice.`;
    }
    default: {
      const unknown: never = failure;

      return unknown;
    }
  }
}

export function recordingFailureTitle(failure: RecordingFailure): string {
  switch (failure.kind) {
    case 'invalid-date': {
      return 'Not recorded';
    }
    case 'board-unavailable': {
      return 'Board unavailable';
    }
    case 'recording-removed': {
      return 'Removed elsewhere';
    }
    case 'unconfirmed': {
      return 'Not confirmed';
    }
    default: {
      const unknown: never = failure;

      return unknown;
    }
  }
}

export function archiveFailureMessage(error: unknown, restore: boolean): string {
  const action = restore ? 'The board was not restored.' : 'The board was not archived.';

  if (hasCode(error, Code.FailedPrecondition)) {
    return restore
      ? `${action} It was already restored on another device.`
      : `${action} It was already archived on another device.`;
  }

  if (hasCode(error, Code.Aborted)) {
    return `${action} It was changed on another device. The latest values are loaded; try again.`;
  }

  return `${action} Check your connection and try again.`;
}

export const archivedElsewhere =
  'This board was archived on another device. Restore it from the archive to change it.';

export function boardChangeMessage(error: unknown, fallback: string): string {
  if (hasCode(error, Code.FailedPrecondition)) {
    return archivedElsewhere;
  }

  if (hasCode(error, Code.Aborted)) {
    return 'This board was changed on another device. The latest values are loaded; save again to replace them.';
  }

  return validationMessageOr(error, fallback);
}

export function entryChangeMessage(error: unknown, fallback: string): string {
  if (hasCode(error, Code.FailedPrecondition)) {
    return archivedElsewhere;
  }

  if (hasCode(error, Code.NotFound)) {
    return 'This entry was removed on another device.';
  }

  if (hasCode(error, Code.Aborted)) {
    return 'This entry was changed on another device. Load the latest values before saving again.';
  }

  return validationMessageOr(error, fallback);
}
