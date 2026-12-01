import type { Page } from '@playwright/test';

import {
  boardCard,
  boardFormField,
  chooseUnit,
  createBoard,
  entries,
  entryAmount,
  entryEditor,
  openBoardForm,
  openDay,
  recordButton,
  recordedEntries,
  removeEntry,
  saveEntry,
  shownText,
  startCorrection,
  uniqueName,
} from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { signInAgainInPopup } from '../support/identity';

async function boardWithOneEntry(page: Page, prefix: string) {
  const name = uniqueName(prefix);
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);

  return { name, board, date, details };
}

async function openTodayOn(other: Page, name: string, date: string) {
  return openDay(other, boardCard(other, name), date, date);
}

test('a correction updates the day and the card, and a removal clears them', async ({
  signedIn: page,
}) => {
  const { board, details } = await boardWithOneEntry(page, 'Study');
  const amount = await startCorrection(details);
  const date = await today(page);

  await expect(amount).toBeFocused();

  await amount.fill('0.75');
  await saveEntry(details);

  await expect(details).toHaveAccessibleDescription('0.75 hours · 1 entry');
  await expect(entryEditor(details)).toHaveCount(0);
  await expect(entries(details)).toContainText('0.75 hours');

  await removeEntry(details);

  await expect(details).toHaveAccessibleDescription('0 hours · no entries yet');

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 0, date)).toBeVisible();
});

test('an invalid correction shows the error next to the field and saves nothing', async ({
  signedIn: page,
}) => {
  const { board, details } = await boardWithOneEntry(page, 'Invalid');
  const amount = await startCorrection(details);
  const date = await today(page);

  await amount.fill('0');
  await saveEntry(details);

  await expect(amount).toHaveAccessibleErrorMessage('Use an amount above 0.');
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(amount).toBeFocused();

  await entryEditor(details).getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.reload();

  await expect(shownText(board, '0.5')).toBeVisible();
  await expect(recordedEntries(board, 1, date)).toBeVisible();
});

test('a competing correction keeps the draft until the latest values are loaded', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  const { name, date, details } = await boardWithOneEntry(page, 'Concurrent');
  const amount = await startCorrection(details);

  await amount.fill('0.35');

  const other = await openDevice(alice);
  const otherDetails = await openTodayOn(other, name, date);

  const otherAmount = await startCorrection(otherDetails);

  await otherAmount.fill('1');
  await saveEntry(otherDetails);

  await expect(otherDetails).toHaveAccessibleDescription('1 hour · 1 entry');

  await saveEntry(details);

  await expect(
    entryEditor(details).getByText('This entry changed on another device.'),
  ).toBeVisible();
  await expect(amount).toHaveValue('0.35');
  await expect(
    entryEditor(details).getByRole('button', { name: 'Save', exact: true }),
  ).toBeDisabled();

  await entryEditor(details).getByRole('button', { name: 'Load latest', exact: true }).click();

  await expect(amount).toHaveValue('1');

  await amount.fill('1.25');
  await saveEntry(details);

  await expect(details).toHaveAccessibleDescription('1.25 hours · 1 entry');
});

test('a draft for an entry removed elsewhere is kept until it is discarded', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  const { name, date, details } = await boardWithOneEntry(page, 'Gone');
  const amount = await startCorrection(details);

  await amount.fill('1.5');

  const other = await openDevice(alice);
  const otherDetails = await openTodayOn(other, name, date);

  await removeEntry(otherDetails);

  await expect(otherDetails).toHaveAccessibleDescription('0 hours · no entries yet');

  await saveEntry(details);

  await expect(details.getByText('This entry was removed on another device.')).toBeVisible();
  await expect(amount).toHaveValue('1.5');

  await details.getByRole('button', { name: 'Discard', exact: true }).click();

  await expect(entryEditor(details)).toHaveCount(0);
  await expect(entries(details)).toHaveCount(0);
});

test('an expired session keeps a correction draft through sign-in', async ({
  signedIn: page,
  context,
  alice,
}) => {
  const { details } = await boardWithOneEntry(page, 'Expired');
  const amount = await startCorrection(details);

  await amount.fill('2.25');
  await context.clearCookies();
  await saveEntry(details);
  await signInAgainInPopup(page, alice);

  await expect(entryAmount(details)).toHaveValue('2.25');

  await saveEntry(details);

  await expect(details).toHaveAccessibleDescription('2.25 hours · 1 entry');
});

test('an expired session keeps a board draft through sign-in', async ({
  signedIn: page,
  context,
  alice,
}) => {
  const name = uniqueName('Recovered');
  const dialog = await openBoardForm(page);

  await boardFormField(dialog, 'Name').fill(name);
  await chooseUnit(page, dialog, 'laps');
  await context.clearCookies();
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();
  await signInAgainInPopup(page, alice);

  await expect(boardFormField(dialog, 'Name')).toHaveValue(name);

  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(boardCard(page, name)).toBeVisible();
});
