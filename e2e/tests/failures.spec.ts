import { BoardService } from '@gen/habit/v1/board_pb';
import { EntryService } from '@gen/habit/v1/entry_pb';

import {
  boardCard,
  createBoard,
  dayCell,
  dayDetails,
  entries,
  openBoardAction,
  openDay,
  recordButton,
  recordedEntries,
  removeEntry,
  saveEntry,
  shownText,
  startCorrection,
  totals,
  uniqueName,
} from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { openSection } from '../support/identity';
import { failNextRequest, failRequests } from '../support/network';

test('failed totals show a retry that loads them', async ({ signedIn: page }) => {
  const name = uniqueName('Totals');
  const board = await createBoard(page, name);
  const region = totals(board, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const restore = await failRequests(page, EntryService.method.summarizePeriod);

  await page.reload();

  const failure = region.getByRole('alert').filter({ hasText: 'Totals could not be loaded.' });

  await expect(failure).toBeVisible();

  await restore();
  await failure.getByRole('button', { name: 'Reload totals', exact: true }).click();

  await expect(failure).toHaveCount(0);
  await expect(region.getByText(/: 1 session this week · /u)).toBeVisible();
});

test('failed day entries show a retry that loads them', async ({ signedIn: page }) => {
  const name = uniqueName('Day entries');
  const board = await createBoard(page, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await failNextRequest(page, EntryService.method.listEntries);
  await dayCell(board, date, date).click();

  const details = dayDetails(page, date, date);
  const failure = details.getByRole('alert').filter({ hasText: 'Entries could not be loaded.' });

  await expect(failure).toBeVisible();
  await expect(entries(details)).toHaveCount(0);

  await failure.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(failure).toHaveCount(0);
  await expect(entries(details)).toHaveCount(1);
});

test('a failed archive load offers a retry that shows the archived boards', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Archive load');
  const board = await createBoard(page, name);

  await openBoardAction(page, name, 'Archive');
  await expect(board).toHaveCount(0);

  const restore = await failRequests(page, BoardService.method.listBoards);

  await page.reload();
  await openSection(page, 'Archive');

  const failure = page.getByRole('alert').filter({ hasText: 'Your boards could not be loaded.' });

  await expect(failure).toBeVisible();

  await restore();
  await failure.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(failure).toHaveCount(0);
  await expect(board.getByText('Read-only', { exact: true })).toBeVisible();
});

test('a failed correction keeps the draft, and saving again stores it', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Failed correction');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);
  const amount = await startCorrection(details);

  await amount.fill('1.75');
  await failNextRequest(page, EntryService.method.updateEntry);
  await saveEntry(details);

  await expect(details.getByRole('alert')).toHaveText(
    'The change was not confirmed. Your draft is preserved; try again.',
  );
  await expect(amount).toHaveValue('1.75');
  await expect(details).toHaveAccessibleDescription('0.5 hours · 1 entry');

  await saveEntry(details);

  await expect(details).toHaveAccessibleDescription('1.75 hours · 1 entry');
  await expect(details.getByRole('alert')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(shownText(board, '1.75')).toBeVisible();
});

test('a failed removal keeps the entry, and removing again removes it', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Failed removal');
  const board = await createBoard(page, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);

  await failNextRequest(page, EntryService.method.deleteEntry);
  await removeEntry(details);

  await expect(details.getByRole('alert')).toHaveText(
    'The removal was not confirmed. Check the day or try again.',
  );
  await expect(entries(details)).toHaveCount(1);

  await removeEntry(details);

  await expect(details).toHaveAccessibleDescription('0 sessions · no entries yet');

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 0, date)).toBeVisible();
});

test('a failed archive shows the failure in the card and keeps the board active', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Failed archive');
  const board = await createBoard(page, name);

  await failNextRequest(page, BoardService.method.archiveBoard);
  await openBoardAction(page, name, 'Archive');

  await expect(board.getByRole('alert')).toHaveText(
    'The board was not archived. Check your connection and try again.',
  );
  await expect(recordButton(board, '1 session', name)).toBeEnabled();

  await page.reload();

  await expect(recordButton(boardCard(page, name), '1 session', name)).toBeEnabled();
});

test('a failed sign-out says so and keeps the user signed in', async ({ signedIn: page }) => {
  await openSection(page, 'Settings');
  await page.route('**/auth/logout', async (route) => route.abort('failed'), { times: 1 });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();

  const failure = page.getByRole('alert').filter({ hasText: 'You are still signed in.' });

  await expect(failure).toContainText(
    'You are still signed in. The server didn’t confirm the sign-out.',
  );

  await failure.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(page.getByRole('link', { name: 'Sign in with Google', exact: true })).toBeVisible();
});
