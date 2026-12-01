import { Code } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { DayOfWeek } from '@/gen/google/type/dayofweek_pb';

import { createFakeBackend } from '../support/fake-backend';
import { distinctStates, fastSaveMs, framesAround } from '../support/frames';
import { goToSection } from '../support/locators';
import { renderApp } from '../support/render-app';

async function openWorkspaceSettings() {
  await goToSection('Settings');

  return page.getByRole('region', { name: 'Workspace' });
}

describe('settings', () => {
  it('applies the first day of the week right away', async () => {
    const { backend } = await renderApp();
    const settings = await openWorkspaceSettings();
    const weekStart = settings.getByRole('radiogroup', { name: 'Week starts on' });

    await expect.element(weekStart.getByRole('radio', { name: 'Monday' })).toBeChecked();

    await weekStart.getByRole('radio', { name: 'Sunday' }).click();

    await expect.element(settings.getByText('Saved')).toBeVisible();
    await expect.element(weekStart.getByRole('radio', { name: 'Sunday' })).toBeChecked();
    expect(backend.workspace().weekStart).toBe(DayOfWeek.SUNDAY);
  });

  it('switches the week start in one frame when the save is fast', async () => {
    const backend = createFakeBackend();

    backend.delay('updateWorkspace', fastSaveMs);
    await renderApp(backend);
    const settings = await openWorkspaceSettings();
    const weekStart = settings.getByRole('radiogroup', { name: 'Week starts on' });

    await expect.element(weekStart.getByRole('radio', { name: 'Monday' })).toBeChecked();

    const frames = await framesAround(async () => {
      await weekStart.getByRole('radio', { name: 'Sunday' }).click();
      await expect.element(settings.getByText('Saved')).toBeVisible();
    });

    expect(distinctStates(frames).map((frame) => frame.split(';')[0])).toStrictEqual([
      'Monday, System',
      'Sunday, System',
    ]);
    expect(
      distinctStates(frames.map((frame) => frame.split('; ').slice(1).join('; '))),
    ).toHaveLength(1);
  });

  it('shows saving only when the save takes noticeable time', async () => {
    const { backend } = await renderApp();
    const settings = await openWorkspaceSettings();
    const release = backend.hold('updateWorkspace');

    await settings.getByRole('radio', { name: 'Sunday' }).click();

    await expect.element(settings.getByRole('radio', { name: 'Sunday' })).toBeChecked();
    await expect.element(settings.getByText('Saving…')).toBeVisible();
    expect(page.getByRole('banner').getByText('Saving…').elements()).toHaveLength(0);
    await expect.element(settings.getByRole('radio', { name: 'Saturday' })).toBeEnabled();

    release();
    await expect.element(settings.getByText('Saved')).toBeVisible();
    await expect.element(page.getByText('Saving…')).not.toBeInTheDocument();
  });

  it('finds and applies a timezone by search', async () => {
    const { backend } = await renderApp();
    const settings = await openWorkspaceSettings();
    const zone = settings.getByRole('combobox', { name: /^Timezone /u });

    await expect.element(zone).toHaveAccessibleName('Timezone UTC (UTC)');

    await zone.click();
    await page.getByPlaceholder('Search timezones').fill('kyiv');
    await page.getByRole('option', { name: /^Europe\/Kyiv/u }).click();

    await expect.element(settings.getByText('Saved')).toBeVisible();
    await expect.element(zone).toHaveAccessibleName('Timezone Europe/Kyiv (UTC+2)');
    expect(backend.workspace().timeZone).toBe('Europe/Kyiv');
  });

  it('keeps a week start changed on another device when the timezone changes', async () => {
    const { backend } = await renderApp();
    const settings = await openWorkspaceSettings();

    backend.changeWorkspaceElsewhere(DayOfWeek.SUNDAY);
    await settings.getByRole('combobox', { name: /^Timezone /u }).click();
    await page.getByPlaceholder('Search timezones').fill('kyiv');
    await page.getByRole('option', { name: /^Europe\/Kyiv/u }).click();

    await expect.element(settings.getByText('Saved')).toBeVisible();
    expect(backend.workspace()).toMatchObject({
      timeZone: 'Europe/Kyiv',
      weekStart: DayOfWeek.SUNDAY,
    });
  });

  it('shows the saved value after a failure and applies the change on retry', async () => {
    const backend = createFakeBackend();

    backend.fail('updateWorkspace', Code.Unavailable);
    await renderApp(backend);

    const settings = await openWorkspaceSettings();
    const weekStart = settings.getByRole('radiogroup', { name: 'Week starts on' });

    await weekStart.getByRole('radio', { name: 'Sunday' }).click();

    await expect
      .element(settings.getByRole('alert'))
      .toMatchTextContent(
        'Your change was not saved. The setting shows the saved value; try again to apply your change.',
      );
    await expect.element(weekStart.getByRole('radio', { name: 'Monday' })).toBeChecked();
    expect(backend.workspace().weekStart).toBe(DayOfWeek.MONDAY);

    await settings.getByRole('button', { name: 'Try again' }).click();

    await expect.element(weekStart.getByRole('radio', { name: 'Sunday' })).toBeChecked();
    await expect.element(settings.getByRole('alert')).not.toBeInTheDocument();
    expect(backend.workspace().weekStart).toBe(DayOfWeek.SUNDAY);
  });

  it('keeps a failed change visible while a later change saves', async () => {
    const backend = createFakeBackend();

    await renderApp(backend);

    const settings = await openWorkspaceSettings();
    const weekStart = settings.getByRole('radiogroup', { name: 'Week starts on' });
    const savedTimeZone = backend.workspace().timeZone;
    const release = backend.hold('updateWorkspace');

    backend.fail('updateWorkspace', Code.Unavailable);
    await settings.getByRole('combobox', { name: /^Timezone /u }).click();
    await page.getByPlaceholder('Search timezones').fill('kyiv');
    await page.getByRole('option', { name: /^Europe\/Kyiv/u }).click();
    await weekStart.getByRole('radio', { name: 'Sunday' }).click();

    release();

    await expect
      .element(settings.getByRole('alert'))
      .toMatchTextContent(
        'Your change was not saved. The setting shows the saved value; try again to apply your change.',
      );
    await expect.element(weekStart.getByRole('radio', { name: 'Sunday' })).toBeChecked();
    await expect.element(settings.getByText('Saved')).not.toBeInTheDocument();
    expect(backend.workspace()).toMatchObject({
      timeZone: savedTimeZone,
      weekStart: DayOfWeek.SUNDAY,
    });

    await settings.getByRole('button', { name: 'Try again' }).click();

    await expect.element(settings.getByRole('alert')).not.toBeInTheDocument();
    await expect
      .element(settings.getByRole('combobox', { name: /^Timezone /u }))
      .toHaveAccessibleName('Timezone Europe/Kyiv (UTC+2)');
    expect(backend.workspace().timeZone).toBe('Europe/Kyiv');
  });

  it('clears a failed change when the saved value is chosen again', async () => {
    const backend = createFakeBackend();

    await renderApp(backend);

    const settings = await openWorkspaceSettings();
    const weekStart = settings.getByRole('radiogroup', { name: 'Week starts on' });

    backend.fail('updateWorkspace', Code.Unavailable);
    await weekStart.getByRole('radio', { name: 'Sunday' }).click();

    await expect.element(settings.getByRole('alert')).toBeVisible();

    await weekStart.getByRole('radio', { name: 'Monday' }).click();

    await expect.element(settings.getByRole('alert')).not.toBeInTheDocument();
    await expect.element(weekStart.getByRole('radio', { name: 'Monday' })).toBeChecked();
    expect(backend.workspace().weekStart).toBe(DayOfWeek.MONDAY);
  });

  it('reports no failure when a later change of the same setting saved', async () => {
    const backend = createFakeBackend();

    await renderApp(backend);

    const settings = await openWorkspaceSettings();
    const zone = settings.getByRole('combobox', { name: /^Timezone /u });
    const release = backend.hold('updateWorkspace');

    backend.fail('updateWorkspace', Code.Unavailable);
    await zone.click();
    await page.getByPlaceholder('Search timezones').fill('kyiv');
    await page.getByRole('option', { name: /^Europe\/Kyiv/u }).click();
    await zone.click();
    await page.getByPlaceholder('Search timezones').fill('paris');
    await page.getByRole('option', { name: /^Europe\/Paris/u }).click();

    release();

    await expect.element(settings.getByText('Saved')).toBeVisible();
    await expect.element(settings.getByRole('alert')).not.toBeInTheDocument();
    expect(backend.workspace().timeZone).toBe('Europe/Paris');
  });
});
