import { useRef, useState } from 'react';
import type { BaseSyntheticEvent } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { busyClock, waitUntilBusyShownLongEnough } from './use-shown-busy';

type TaskKind = 'submit' | 'action';

type Task = {
  kind: TaskKind;
  run: () => Promise<void>;
};

type SavedValues<Values> = {
  typed: Values;
  saved: Values;
};

type LatestSubmitOptions = {
  saveResubmit: boolean;
};

export function useLatestSubmit<Values extends FieldValues>(
  form: UseFormReturn<Values>,
  save: (values: Values) => Promise<boolean>,
  finish: (values: Values) => void,
  options?: LatestSubmitOptions,
) {
  const saveResubmit = options?.saveResubmit ?? true;
  const running = useRef<Task | null>(null);
  const next = useRef<Task | null>(null);
  const savedInRun = useRef<SavedValues<Values> | null>(null);
  const kindSince = useRef(0);
  const abandoned = useRef<(() => void) | null>(null);
  const [runningKind, setRunningKind] = useState<TaskKind | null>(null);
  const [savedEarlier, setSavedEarlier] = useState<Values | null>(null);

  async function enqueue(task: Task) {
    abandoned.current = null;

    if (running.current) {
      if (next.current?.kind !== 'action') {
        next.current = task;
      }

      return;
    }

    try {
      await runQueued(task);
    } finally {
      running.current = null;
      savedInRun.current = null;
      setRunningKind(null);
    }
  }

  async function runQueued(task: Task): Promise<void> {
    if (running.current?.kind !== task.kind) {
      kindSince.current = busyClock();
    }

    running.current = task;
    setRunningKind(task.kind);
    takeQueued();
    await task.run();

    const queued = takeQueued();

    if (queued) {
      await runQueued(queued);
    }
  }

  function takeQueued(): Task | null {
    const queued = next.current;

    next.current = null;

    return queued;
  }

  async function shownLongEnough() {
    await waitUntilBusyShownLongEnough(kindSince.current);
  }

  function hasQueued(): boolean {
    return next.current !== null;
  }

  async function saveValid(): Promise<Values | null> {
    let saved: Values | null = null;

    await form.handleSubmit(async (values) => {
      saved = (await save(values)) ? values : null;
    })();

    return saved;
  }

  async function submitLatest() {
    const typed = structuredClone(form.getValues());
    const alreadySaved = savedInRun.current;

    if (alreadySaved && sameValues(typed, alreadySaved.typed)) {
      await shownLongEnough();
      finishUnlessSuperseded(alreadySaved);

      return;
    }

    setSavedEarlier(null);

    const saved = await saveValid();

    if (saved === null) {
      if (next.current?.kind === 'submit') {
        takeQueued();
      }

      abandoned.current?.();

      return;
    }

    const savedValues = { typed, saved };

    savedInRun.current = savedValues;

    if (next.current) {
      return;
    }

    if (abandoned.current) {
      abandoned.current();

      return;
    }

    if (sameValues(form.getValues(), typed)) {
      await shownLongEnough();
    }

    finishUnlessSuperseded(savedValues);
  }

  function finishUnlessSuperseded({ typed, saved }: SavedValues<Values>) {
    if (hasQueued() || abandoned.current) {
      return;
    }

    if (sameValues(form.getValues(), typed)) {
      finish(saved);

      return;
    }

    setSavedEarlier(saved);
  }

  return {
    pending: runningKind !== null,
    runningKind,
    savedEarlier,
    abandon: (afterRun: () => void) => {
      if (running.current) {
        abandoned.current = afterRun;
        takeQueued();
      }

      setSavedEarlier(null);
    },
    exclusive: async (action: () => Promise<boolean>, done?: () => void) => {
      if (running.current?.kind === 'action') {
        return;
      }

      await enqueue({
        kind: 'action',
        run: async () => {
          if (!(await action())) {
            takeQueued();

            return;
          }

          savedInRun.current = null;

          if (next.current) {
            return;
          }

          await shownLongEnough();

          if (!hasQueued() && !abandoned.current) {
            done?.();
          }
        },
      });
    },
    submit: async (event?: BaseSyntheticEvent) => {
      event?.preventDefault();

      if (running.current && !saveResubmit) {
        return;
      }

      await enqueue({ kind: 'submit', run: submitLatest });
    },
  };
}

function sameValues(current: FieldValues, submitted: FieldValues): boolean {
  return JSON.stringify(current) === JSON.stringify(submitted);
}
