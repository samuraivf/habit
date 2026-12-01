import { expect } from 'vitest';

export const fastSaveMs = 60;

const busyText = /Saving…|Creating…|Removing…|Restoring…|Signing out…/u;

export function screenState(): string {
  const checked = [...document.querySelectorAll('[role="radio"][data-state="checked"]')]
    .map((radio) => radio.textContent.trim())
    .join(', ');
  const disabled = document.querySelectorAll(':disabled, [data-disabled]').length;
  const spinners = document.querySelectorAll('.animate-spin').length;
  const busy = busyText.test(document.body.textContent) ? 'busy text' : 'no busy text';

  return `${checked}; ${String(disabled)} disabled; ${String(spinners)} spinning; ${busy}`;
}

export function recordFrames(count: number): string[] {
  const frames: string[] = [];
  const record = () => {
    frames.push(screenState());

    if (frames.length < count) {
      requestAnimationFrame(record);
    }
  };

  requestAnimationFrame(record);

  return frames;
}

export async function framesAround(action: () => Promise<void>, count = 30): Promise<string[]> {
  const before = screenState();
  const frames = recordFrames(count);

  await action();
  await expect.poll(() => frames.length, { timeout: 10_000 }).toBe(count);

  return [before, ...frames];
}

export function distinctStates(frames: string[]): string[] {
  return frames.filter((frame, index) => frame !== frames[index - 1]);
}
