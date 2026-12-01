import { createBoard, recordButton, recordedEntries, uniqueName } from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { openSettings, signInAgainInPopup, weekStartOption } from '../support/identity';

test('a settings change during an expired session applies on try again after sign-in', async ({
  signedIn: page,
  context,
  alice,
}) => {
  const settings = await openSettings(page);

  await context.clearCookies();
  await weekStartOption(settings, 'Sunday').click();
  await signInAgainInPopup(page, alice);

  await expect(weekStartOption(settings, 'Monday')).toBeChecked();

  await settings.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(settings.getByText('Saved', { exact: true })).toBeVisible();
  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();

  await page.reload();

  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();
});

test('a recording during an expired session is retried once after sign-in', async ({
  signedIn: page,
  context,
  alice,
}) => {
  const name = uniqueName('Expired recording');
  const board = await createBoard(page, name);
  const date = await today(page);

  await context.clearCookies();
  await recordButton(board, '1 session', name).click();
  await signInAgainInPopup(page, alice);

  await expect(recordedEntries(board, 0, date)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /^Recorded /u })).toHaveCount(0);

  await page
    .getByRole('alert')
    .filter({ hasText: 'Not confirmed' })
    .getByRole('button', { name: 'Try again', exact: true })
    .click();

  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
});
