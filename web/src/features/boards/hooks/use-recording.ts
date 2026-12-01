import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useClients } from '@/lib/api-context';

import { createEntry } from '../api/entries';
import { recordingFailure } from '../errors';
import type { Board, RecordingAttempt, RecordingFailure, RecordingOutcome } from '../types';
import { recordingSummary, withOutcome } from '../utils/recording';
import { useRefreshBoards } from './use-boards';

const recordedNoticeMs = 4000;

export function useRecording(reloadBoards: () => Promise<{ isSuccess: boolean }>) {
  const clients = useClients();
  const refresh = useRefreshBoards();
  const [outcomes, setOutcomes] = useState<RecordingOutcome[]>([]);

  const save = useMutation({
    mutationFn: async (attempt: RecordingAttempt) => createEntry(clients, attempt),
    scope: { id: 'recording' },
    retry: false,
  });

  const state = recordingSummary(outcomes);
  const shownRecorded = state.status === 'recorded' ? state.attempt.requestId : null;

  useEffect(() => {
    const timer =
      shownRecorded === null
        ? undefined
        : setTimeout(() => {
            setOutcomes((current) => current.filter((outcome) => outcome.status !== 'recorded'));
          }, recordedNoticeMs);

    return () => {
      clearTimeout(timer);
    };
  }, [shownRecorded]);

  function settle(outcome: RecordingOutcome) {
    setOutcomes((current) => withOutcome(current, outcome));
  }

  async function start(attempt: RecordingAttempt) {
    settle({ status: 'pending', attempt });

    const failure = await saved(attempt);

    if (failure?.kind !== 'unconfirmed') {
      await refresh();
    }

    settle(failure ? { status: 'failed', attempt, failure } : { status: 'recorded', attempt });
  }

  async function saved(attempt: RecordingAttempt): Promise<RecordingFailure | null> {
    try {
      await save.mutateAsync(attempt);

      return null;
    } catch (error: unknown) {
      return recordingFailure(error);
    }
  }

  function forget(requestId: string) {
    setOutcomes((current) => current.filter((outcome) => outcome.attempt.requestId !== requestId));
  }

  return {
    state,
    outcomes,
    record: (board: Board, date: string) => {
      void start({ board, date, requestId: crypto.randomUUID() });
    },
    retry: () => {
      if (state.status === 'failed') {
        void start(state.attempt);
      }
    },
    dismiss: () => {
      if (state.status === 'idle') {
        return;
      }

      forget(state.attempt.requestId);

      if (state.status === 'failed' && state.failure.kind === 'unconfirmed') {
        void refresh();
      }
    },
    reloadBoards: async () => {
      const result = await reloadBoards();

      if (result.isSuccess) {
        setOutcomes((current) => current.filter((outcome) => outcome.status !== 'failed'));
      }
    },
  };
}
