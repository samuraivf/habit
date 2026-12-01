import { useEffect, useState } from 'react';

import { busyShownRemainingMs, revealDelayMs, shortestShownMs } from '@/utils/busy';

export function useShownBusy(busy: boolean): boolean {
  const [shownSince, setShownSince] = useState<number | null>(null);

  useEffect(() => {
    const timer = nextChange(busy, shownSince, setShownSince);

    return () => {
      clearTimeout(timer);
    };
  }, [busy, shownSince]);

  return shownSince !== null;
}

export function busyClock(): number {
  return performance.now();
}

export async function waitUntilBusyShownLongEnough(busySince: number): Promise<void> {
  const remaining = busyShownRemainingMs(busySince, busyClock());

  if (remaining === 0) {
    return;
  }

  // oxlint-disable-next-line typescript/no-invalid-void-type -- a wait resolves with no value, and oxlint misses that this is a generic argument
  const { promise, resolve } = Promise.withResolvers<void>();

  setTimeout(resolve, remaining);
  await promise;
}

function nextChange(
  busy: boolean,
  shownSince: number | null,
  setShownSince: (since: number | null) => void,
): ReturnType<typeof setTimeout> | undefined {
  if (busy && shownSince === null) {
    return setTimeout(() => {
      setShownSince(performance.now());
    }, revealDelayMs);
  }

  if (!busy && shownSince !== null) {
    const shownFor = performance.now() - shownSince;

    return setTimeout(
      () => {
        setShownSince(null);
      },
      Math.max(0, shortestShownMs - shownFor),
    );
  }

  return undefined;
}
