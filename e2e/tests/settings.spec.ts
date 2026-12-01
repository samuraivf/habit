import { SessionService } from '@gen/habit/v1/session_pb';

import { choosePeriod, createBoard, recordOn, totals, uniqueName } from '../support/boards';
import { expect, test } from '../support/fixtures';
import { openSection, openSettings, weekStartOption } from '../support/identity';
import { failNextRequest } from '../support/network';

test('the week start and timezone apply at once and survive a reload', async ({
  signedIn: page,
}) => {
  const settings = await openSettings(page);
  const zone = settings.getByRole('combobox', { name: /^Timezone /u });

  await expect(zone).toHaveAccessibleName('Timezone UTC (UTC)');

  await weekStartOption(settings, 'Sunday').click();

  await expect(settings.getByText('Saved', { exact: true })).toBeVisible();
  await expect(settings.getByText('Saved', { exact: true })).toBeHidden({ timeout: 5000 });

  await zone.click();
  await page.getByRole('combobox', { name: 'Search timezones' }).fill('kyiv');
  await page.getByRole('option', { name: /^Europe\/Kyiv/u }).click();

  await expect(zone).toHaveAccessibleName(/^Timezone Europe\/Kyiv \(UTC\+\d\)$/u);

  await page.reload();

  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();
  await expect(zone).toHaveAccessibleName(/^Timezone Europe\/Kyiv \(UTC\+\d\)$/u);
});

test('the week start moves a Saturday entry out of the week that a Sunday starts', async ({
  signedIn: page,
}) => {
  await page.clock.install({ time: new Date('2026-11-18T12:00:00Z') });
  await page.reload();

  const name = uniqueName('Week start');
  const board = await createBoard(page, name);
  const date = '2026-11-18';
  const region = totals(board, name);

  await recordOn(page, board, name, '1 session', '2026-11-14', date);
  await recordOn(page, board, name, '1 session', '2026-11-15', date);
  await choosePeriod(region, 'Week');

  await expect(
    region.getByText('Week of Mon 16 Nov 2026: 0 sessions this week · 2 sessions last week', {
      exact: true,
    }),
  ).toBeVisible();

  const settings = await openSettings(page);

  await weekStartOption(settings, 'Sunday').click();
  await expect(settings.getByText('Saved', { exact: true })).toBeVisible();

  await openSection(page, 'Activities');
  await choosePeriod(region, 'Week');

  await expect(
    region.getByText('Week of Sun 15 Nov 2026: 1 session this week · 1 session last week', {
      exact: true,
    }),
  ).toBeVisible();
});

test('the grid starts its weeks on the chosen week start', async ({ signedIn: page }) => {
  const name = uniqueName('Grid');
  const board = await createBoard(page, name);
  const grid = board.getByRole('group', { name: /: the last 12 months, one square per day\./u });
  const days = grid.getByRole('button');

  await expect(days.first()).toHaveAccessibleName(/^Mon /u);

  const settings = await openSettings(page);

  await weekStartOption(settings, 'Sunday').click();
  await expect(settings.getByText('Saved', { exact: true })).toBeVisible();

  await openSection(page, 'Activities');

  await expect(days.first()).toHaveAccessibleName(/^Sun /u);
  await expect(days.nth(7)).toHaveAccessibleName(/^Sun /u);
});

test('a failed settings change shows the saved value and applies on try again', async ({
  signedIn: page,
}) => {
  const settings = await openSettings(page);

  await failNextRequest(page, SessionService.method.updateWorkspace);
  await weekStartOption(settings, 'Sunday').click();

  await expect(settings.getByRole('alert')).toContainText(
    'Your change was not saved. The setting shows the saved value; try again to apply your change.',
  );
  await expect(weekStartOption(settings, 'Monday')).toBeChecked();

  await settings.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(settings.getByText('Saved', { exact: true })).toBeVisible();
  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();

  await page.reload();

  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();
});
