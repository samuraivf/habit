import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { createFakeBackend } from '../support/fake-backend';
import { goToSection } from '../support/locators';
import { renderApp } from '../support/render-app';

function shownTheme(): string {
  const dark = document.documentElement.classList.contains('dark');
  const chosen = document.querySelector('[aria-label="Theme"] [data-state="checked"]');

  return `${dark ? 'dark' : 'light'} page, ${chosen?.getAttribute('value') ?? 'none'} chosen`;
}

function fadingElements(): number {
  return document.getAnimations().filter((animation) => animation instanceof CSSTransition).length;
}

function recordFrames(count: number): string[] {
  const frames: string[] = [];
  const record = () => {
    frames.push(`${shownTheme()}, ${String(fadingElements())} fading`);

    if (frames.length < count) {
      requestAnimationFrame(record);
    }
  };

  requestAnimationFrame(record);

  return frames;
}

function switchingClass(): boolean {
  return document.documentElement.classList.contains('theme-switching');
}

function clickOption(name: string) {
  page
    .getByRole('radio', { name })
    .element()
    .dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

async function switchToDark(): Promise<string[]> {
  await renderApp(createFakeBackend());
  await goToSection('Settings');
  await page.getByRole('radio', { name: 'Light' }).click();

  const dark = page.getByRole('radio', { name: 'Dark' });

  await dark.hover();
  await expect.poll(fadingElements).toBe(0);

  const frames = recordFrames(30);

  await dark.click();

  await expect.poll(() => frames.length, { timeout: 10_000 }).toBe(30);
  await expect.poll(switchingClass).toBe(false);

  return frames;
}

async function withoutViewTransitions<Result>(run: () => Promise<Result>): Promise<Result> {
  const viewTransition =
    Object.getOwnPropertyDescriptor(Document.prototype, 'startViewTransition') ?? {};

  Reflect.deleteProperty(Document.prototype, 'startViewTransition');

  try {
    return await run();
  } finally {
    Object.defineProperty(Document.prototype, 'startViewTransition', viewTransition);
  }
}

const steadyFrames = new Set([
  'light page, light chosen, 0 fading',
  'dark page, dark chosen, 0 fading',
]);

describe('theme', () => {
  it('changes every color in the same frame as the chosen option', async () => {
    expect(new Set(await switchToDark())).toStrictEqual(steadyFrames);
  });

  it('settles on the last theme without fading when the user switches twice quickly', async () => {
    await renderApp(createFakeBackend());
    await goToSection('Settings');
    await page.getByRole('radio', { name: 'Dark' }).click();
    await page.getByRole('heading', { name: 'Settings' }).hover();
    await expect.poll(switchingClass).toBe(false);
    await expect.poll(fadingElements).toBe(0);

    const frames = recordFrames(40);

    clickOption('Light');
    await expect.poll(shownTheme).toBe('light page, light chosen');
    expect(switchingClass()).toBe(true);
    clickOption('Dark');

    await expect.poll(() => frames.length, { timeout: 10_000 }).toBe(40);
    await expect.poll(switchingClass).toBe(false);
    expect(new Set(frames)).toStrictEqual(steadyFrames);
    expect(shownTheme()).toBe('dark page, dark chosen');
  });

  it('follows a theme chosen in another tab on any page without fading', async () => {
    localStorage.setItem('habit.theme', 'light');
    await renderApp(createFakeBackend());
    await expect.poll(fadingElements).toBe(0);

    const frames = recordFrames(30);

    localStorage.setItem('habit.theme', 'dark');
    globalThis.dispatchEvent(new StorageEvent('storage', { key: 'habit.theme' }));

    await expect.poll(() => frames.length, { timeout: 10_000 }).toBe(30);
    await expect.poll(switchingClass).toBe(false);
    expect(new Set(frames)).toStrictEqual(
      new Set(['light page, none chosen, 0 fading', 'dark page, none chosen, 0 fading']),
    );

    await goToSection('Settings');

    await expect.element(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  });

  it('changes every color in the same frame in a browser without view transitions', async () => {
    expect(new Set(await withoutViewTransitions(switchToDark))).toStrictEqual(steadyFrames);
  });
});
