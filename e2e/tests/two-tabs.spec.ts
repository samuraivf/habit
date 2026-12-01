import { BoardService } from '@gen/habit/v1/board_pb';
import { EntryService } from '@gen/habit/v1/entry_pb';
import type { BrowserContext, Page } from '@playwright/test';

import {
  boardCard,
  createBoard,
  entries,
  openDay,
  openBoardAction,
  recordButton,
  recordedEntries,
  removeEntry,
  saveEntry,
  startCorrection,
  uniqueName,
  yearSummary,
} from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { openSection } from '../support/identity';
import { holdNextRequest } from '../support/network';

async function secondTab(context: BrowserContext, section: string): Promise<Page> {
  const tab = await context.newPage();

  await tab.goto('/');
  await openSection(tab, section);

  return tab;
}

test('archiving a board from 2 tabs at once archives it once', async ({
  signedIn: page,
  context,
}) => {
  const name = uniqueName('Twice archived');
  const board = await createBoard(page, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const tab = await secondTab(context, 'Activities');
  const release = await holdNextRequest(tab, BoardService.method.archiveBoard);
  const archived = tab.waitForResponse((response) => response.url().endsWith('/ArchiveBoard'));

  await openBoardAction(tab, name, 'Archive');
  await openBoardAction(page, name, 'Archive');

  await expect(board).toHaveCount(0);

  release();

  const response = await archived;

  expect(response.status()).toBe(400);
  expect(await response.text()).toContain('failed_precondition');

  await expect(boardCard(tab, name)).toHaveCount(0);

  await openSection(tab, 'Archive');

  await expect(boardCard(tab, name)).toHaveCount(1);
  await expect(yearSummary(boardCard(tab, name))).toHaveText(
    '1 session in the past year · 1 active day',
  );

  await page.reload();
  await openSection(page, 'Archive');

  await expect(boardCard(page, name)).toHaveCount(1);
});

test('restoring a board from 2 tabs at once restores it once', async ({
  signedIn: page,
  context,
}) => {
  const name = uniqueName('Twice restored');
  const board = await createBoard(page, name);

  await openBoardAction(page, name, 'Archive');
  await expect(board).toHaveCount(0);
  await openSection(page, 'Archive');

  const tab = await secondTab(context, 'Archive');
  const tabBoard = boardCard(tab, name);
  const release = await holdNextRequest(tab, BoardService.method.restoreBoard);
  const restored = tab.waitForResponse((response) => response.url().endsWith('/RestoreBoard'));

  await tabBoard.getByRole('button', { name: `Restore ${name}`, exact: true }).click();
  await board.getByRole('button', { name: `Restore ${name}`, exact: true }).click();

  await expect(board).toHaveCount(0);

  release();

  const response = await restored;

  expect(response.status()).toBe(400);
  expect(await response.text()).toContain('failed_precondition');

  await expect(tabBoard).toHaveCount(0);

  await openSection(tab, 'Activities');

  await expect(recordButton(tabBoard, '1 session', name)).toBeEnabled();

  await page.reload();

  await expect(boardCard(page, name)).toHaveCount(0);

  await openSection(page, 'Activities');

  await expect(boardCard(page, name)).toHaveCount(1);
});

test('removing the same entry from 2 tabs removes it once', async ({ signedIn: page, context }) => {
  const name = uniqueName('Twice removed');
  const board = await createBoard(page, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const tab = await secondTab(context, 'Activities');
  const tabDetails = await openDay(tab, boardCard(tab, name), date, date);

  await expect(entries(tabDetails)).toHaveCount(1);

  const details = await openDay(page, board, date, date);
  const release = await holdNextRequest(tab, EntryService.method.deleteEntry);

  await removeEntry(tabDetails);
  await removeEntry(details);

  await expect(details).toHaveAccessibleDescription('0 sessions · no entries yet');

  release();

  await expect(tabDetails).toHaveAccessibleDescription('0 sessions · no entries yet');
  await expect(entries(tabDetails)).toHaveCount(0);

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 0, date)).toBeVisible();
});

test('a recording into a board archived in another tab is refused and adds nothing', async ({
  signedIn: page,
  context,
}) => {
  const name = uniqueName('Archived while recording');
  const board = await createBoard(page, name);
  const tab = await secondTab(context, 'Activities');
  const release = await holdNextRequest(tab, EntryService.method.createEntry);

  await recordButton(boardCard(tab, name), '1 session', name).click();
  await openBoardAction(page, name, 'Archive');

  await expect(board).toHaveCount(0);

  release();

  await expect(tab.getByRole('alert')).toContainText(
    `${name} was archived or removed on another device. Refresh to see your current boards.`,
  );
  await expect(tab.getByRole('status').filter({ hasText: /^Recorded /u })).toHaveCount(0);

  await openSection(page, 'Archive');

  await expect(yearSummary(board)).toHaveText('0 sessions in the past year · 0 active days');
});

test('a correction on a board archived in another tab keeps its draft and says why', async ({
  signedIn: page,
  context,
}) => {
  const name = uniqueName('Archived while correcting');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);
  const amount = await startCorrection(details);

  await amount.fill('2');

  const tab = await secondTab(context, 'Activities');

  await openBoardAction(tab, name, 'Archive');
  await expect(boardCard(tab, name)).toHaveCount(0);

  await saveEntry(details);

  await expect(details.getByRole('alert').first()).toContainText(
    'This board was archived on another device.',
  );
  await expect(amount).toHaveValue('2');

  await openSection(tab, 'Archive');

  await expect(yearSummary(boardCard(tab, name))).toHaveText(
    '0.5 hours in the past year · 1 active day',
  );
});
