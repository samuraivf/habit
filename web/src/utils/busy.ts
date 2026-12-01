export const revealDelayMs = 300;
export const shortestShownMs = 500;

export function busyShownRemainingMs(busySince: number, now: number): number {
  const busyFor = now - busySince;

  if (busyFor < revealDelayMs) {
    return 0;
  }

  return Math.max(0, revealDelayMs + shortestShownMs - busyFor);
}
