import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { useShownBusy } from '@/hooks/use-shown-busy';
import { validationMessageOr } from '@/lib/api-client';
import { useClients } from '@/lib/api-context';

import { updateWorkspace } from '../api/session';
import type { Identity, WorkspaceSettings } from '../types';

const savedNoticeMs = 3000;

type SettingsChange = Partial<WorkspaceSettings>;

type ChangeInFlight = {
  id: number;
  change: SettingsChange;
};

type LastSent = {
  timeZone: number | null;
  weekStart: number | null;
};

type FailedChange = {
  change: SettingsChange;
  error: unknown;
};

export function useWorkspaceSettings(identity: Identity, onSaved: () => Promise<void>) {
  const clients = useClients();
  const nextId = useRef(0);
  const lastSent = useRef<LastSent>({ timeZone: null, weekStart: null });
  const [inFlight, setInFlight] = useState<readonly ChangeInFlight[]>([]);
  const [failed, setFailed] = useState<FailedChange | null>(null);

  const mutation = useMutation({
    mutationFn: async ({ change }: ChangeInFlight) => updateWorkspace(clients.session, change),
    scope: { id: 'workspace-settings' },
    meta: { ownStatus: true },
    onSuccess: onSaved,
    onError: (error, { id, change }) => {
      const unsent = notSentLater(change, id, lastSent.current);

      if (unsent) {
        setFailed((current) => ({ change: { ...current?.change, ...unsent }, error }));
      }
    },
    onSettled: (_, __, { id }) => {
      setInFlight((current) => current.filter((item) => item.id !== id));
    },
  });

  const { isSuccess, reset } = mutation;
  const saving = useShownBusy(inFlight.length > 0);

  useEffect(() => {
    const timer = isSuccess ? setTimeout(reset, savedNoticeMs) : undefined;

    return () => {
      clearTimeout(timer);
    };
  }, [isSuccess, reset]);

  const shown = inFlight.reduce<WorkspaceSettings>(
    (settings, { change }) => Object.assign(settings, change),
    { timeZone: identity.timeZone, weekStart: identity.weekStart },
  );

  function send(change: SettingsChange) {
    const item = { id: nextId.current, change };

    nextId.current += 1;
    lastSent.current = {
      timeZone: change.timeZone === undefined ? lastSent.current.timeZone : item.id,
      weekStart: change.weekStart === undefined ? lastSent.current.weekStart : item.id,
    };
    setFailed((current) => withoutSent(current, change));
    setInFlight((current) => [...current, item]);
    mutation.mutate(item);
  }

  return {
    settings: shown,
    saving,
    saved: isSuccess && failed === null && inFlight.length === 0 && !saving,
    error: failed
      ? validationMessageOr(
          failed.error,
          'Your change was not saved. The setting shows the saved value; try again to apply your change.',
        )
      : null,
    save: (change: SettingsChange) => {
      const next = { ...shown, ...change };

      setFailed((current) => withoutSent(current, change));

      if (next.timeZone !== shown.timeZone || next.weekStart !== shown.weekStart) {
        send(change);
      }
    },
    retry: () => {
      if (failed) {
        send(failed.change);
      }
    },
  };
}

function withoutSent(failed: FailedChange | null, sent: SettingsChange): FailedChange | null {
  if (!failed) {
    return null;
  }

  const change = { ...failed.change };

  if (sent.timeZone !== undefined) {
    delete change.timeZone;
  }

  if (sent.weekStart !== undefined) {
    delete change.weekStart;
  }

  return change.timeZone === undefined && change.weekStart === undefined
    ? null
    : { ...failed, change };
}

function notSentLater(
  change: SettingsChange,
  id: number,
  lastSent: LastSent,
): SettingsChange | null {
  const unsent: SettingsChange = {};

  if (change.timeZone !== undefined && lastSent.timeZone === id) {
    unsent.timeZone = change.timeZone;
  }

  if (change.weekStart !== undefined && lastSent.weekStart === id) {
    unsent.weekStart = change.weekStart;
  }

  return unsent.timeZone === undefined && unsent.weekStart === undefined ? null : unsent;
}
