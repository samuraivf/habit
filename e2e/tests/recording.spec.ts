import { EntryService } from '@gen/habit/v1/entry_pb';
import type { Page } from '@playwright/test';

import {
  boardCard,
  createBoard,
  dayCell,
  entries,
  openDay,
  recordButton,
  recordedEntries,
  removeEntry,
  saveEntry,
  shownText,
  startCorrection,
  uniqueName,
} from '../support/boards';
import { addDays, dayName, shortDayName, today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { loseNextResponse } from '../support/network';

function failure(page: Page, title: string) {
  return page.getByRole('alert').filter({ hasText: title });
}

test('one click records one entry that survives a reload and reaches another device', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  const name = uniqueName('Gym');
  const board = await createBoard(page, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /^Recorded /u })).toHaveText(
    `Recorded +1 session on ${name}.`,
  );
  await expect(dayCell(board, date, date)).toHaveAccessibleName(
    `${shortDayName(date, date)}: 1 session, 1 entry`,
  );

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const other = await openDevice(alice);
  const details = await openDay(other, boardCard(other, name), date, date);

  await expect(entries(details)).toHaveCount(1);
  await expect(details).toHaveAccessibleDescription('1 session · 1 entry');
});

test('a recording that never reaches the server shows no success and retries into one entry', async ({
  signedIn: page,
  context,
}) => {
  const name = uniqueName('Offline');
  const board = await createBoard(page, name);
  const date = await today(page);

  await context.setOffline(true);
  await recordButton(board, '1 session', name).click();

  await expect(failure(page, 'Not confirmed')).toContainText(
    `+1 session on ${name} for today isn't confirmed yet. Try again: it won't be counted twice.`,
  );
  await expect(page.getByRole('status').filter({ hasText: /^Recorded /u })).toHaveCount(0);
  await expect(recordedEntries(board, 0, date)).toBeVisible();

  await context.setOffline(false);
  await failure(page, 'Not confirmed').getByRole('button', { name: 'Try again' }).click();

  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
});

test('a retry after a lost response does not duplicate the entry, and a new click adds one', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Reading');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.15' });
  const date = await today(page);
  const record = recordButton(board, '0.15 hours', name);

  await loseNextResponse(page, EntryService.method.createEntry);
  await record.click();

  await expect(failure(page, 'Not confirmed')).toBeVisible();
  await expect(record).toBeEnabled();

  await failure(page, 'Not confirmed').getByRole('button', { name: 'Try again' }).click();

  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await record.click();

  await expect(recordedEntries(board, 2, date)).toBeVisible();

  await page.reload();

  await expect(recordedEntries(board, 2, date)).toBeVisible();
  await expect(shownText(board, '0.3')).toBeVisible();
});

test('a reload after a lost response shows the one saved entry', async ({ signedIn: page }) => {
  const name = uniqueName('Reload');
  const board = await createBoard(page, name);
  const date = await today(page);

  await loseNextResponse(page, EntryService.method.createEntry);
  await recordButton(board, '1 session', name).click();

  await expect(failure(page, 'Not confirmed')).toBeVisible();

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
});

test('retrying a lost recording that was removed elsewhere reports it instead of recreating it', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  const name = uniqueName('Removed');
  const board = await createBoard(page, name);
  const date = await today(page);

  await loseNextResponse(page, EntryService.method.createEntry);
  await recordButton(board, '1 session', name).click();

  await expect(failure(page, 'Not confirmed')).toBeVisible();

  const other = await openDevice(alice);
  const otherDetails = await openDay(other, boardCard(other, name), date, date);

  await removeEntry(otherDetails);

  await expect(otherDetails).toHaveAccessibleDescription('0 sessions · no entries yet');

  await failure(page, 'Not confirmed').getByRole('button', { name: 'Try again' }).click();

  await expect(failure(page, 'Removed elsewhere')).toContainText(
    `+1 session on ${name} was saved and then removed on another device, so it wasn't added again.`,
  );

  await page.reload();

  await expect(recordedEntries(board, 0, date)).toBeVisible();
});

test('a future day cannot be opened', async ({ signedIn: page }) => {
  await page.clock.install({ time: new Date('2026-11-18T12:00:00Z') });
  await page.reload();

  const name = uniqueName('Future');
  const board = await createBoard(page, name);

  await expect(dayCell(board, '2026-11-18', '2026-11-18')).toBeEnabled();
  await expect(
    board.getByRole('button', { name: 'Thu 19 Nov, future', exact: true }),
  ).toBeDisabled();
  await expect(
    board.getByRole('button', { name: 'Sun 22 Nov, future', exact: true }),
  ).toBeDisabled();
});

test('an earlier day can be recorded, corrected and removed from its day details', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Earlier');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.1' });
  const current = await today(page);
  const date = addDays(current, -40);
  const details = await openDay(page, board, date, current);

  await details
    .getByRole('button', {
      name: `Add 0.1 hours to ${name} on ${dayName(date, current)}`,
      exact: true,
    })
    .click();

  await expect(entries(details)).toHaveCount(1);
  await expect(details).toHaveAccessibleDescription('0.1 hours · 1 entry');

  const amount = await startCorrection(details);

  await amount.fill('0.5');
  await saveEntry(details);

  await expect(details).toHaveAccessibleDescription('0.5 hours · 1 entry');

  await page.reload();

  const reopened = await openDay(page, board, date, current);

  await expect(reopened).toHaveAccessibleDescription('0.5 hours · 1 entry');

  await removeEntry(reopened);

  await expect(reopened).toHaveAccessibleDescription('0 hours · no entries');
  await expect(entries(reopened)).toHaveCount(0);
});
