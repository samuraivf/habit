import { BoardService } from '@gen/habit/v1/board_pb';
import { EntryService } from '@gen/habit/v1/entry_pb';

import {
  boardCard,
  boardFormField,
  chooseUnit,
  createBoard,
  openBoardAction,
  openBoardForm,
  recordButton,
  recordedEntries,
  uniqueName,
} from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { newAccount, signIn } from '../support/identity';
import { failNextRequest, failRequests, holdNextRequest } from '../support/network';

const offlineStrip = 'You’re offline. Recording needs a connection. What you type stays on screen';

test('desktop navigates with a sidebar and a phone with a bottom tab bar', async ({
  signedIn: page,
}) => {
  const sidebar = page.getByRole('navigation', { name: 'Main', exact: true });
  const tabBar = page.getByRole('navigation', { name: 'Sections', exact: true });

  await page.setViewportSize({ width: 1280, height: 800 });

  await expect(sidebar).toBeVisible();
  await expect(tabBar).toBeHidden();

  await sidebar.getByRole('link', { name: 'Archive', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Archive', level: 1 })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Archive', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );

  await page.setViewportSize({ width: 390, height: 844 });

  await expect(sidebar).toBeHidden();
  await expect(tabBar).toBeVisible();
  await expect(tabBar).toBeInViewport({ ratio: 1 });

  await tabBar.getByRole('link', { name: 'Settings', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
  await expect(tabBar.getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('offline shows in the header and as a strip, and a board draft waits for the connection', async ({
  signedIn: page,
  context,
}) => {
  const header = page.getByRole('banner', { includeHidden: true });
  const strip = page.getByText(offlineStrip);
  const name = uniqueName('Offline draft');

  await expect(header).not.toContainText('Offline');
  await expect(strip).toHaveCount(0);

  await context.setOffline(true);

  await expect(header).toContainText('Offline');
  await expect(strip).toBeVisible();

  const dialog = await openBoardForm(page);
  const nameField = boardFormField(dialog, 'Name');

  await nameField.fill(name);
  await chooseUnit(page, dialog, 'sessions');
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(nameField).toHaveValue(name);

  await context.setOffline(false);

  await expect(header).not.toContainText('Offline');
  await expect(strip).toHaveCount(0);

  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(dialog).toHaveCount(0);

  await page.reload();

  await expect(boardCard(page, name)).toHaveCount(1);
});

test('the header says Saving… while a recording, a color change and an archive are saving', async ({
  signedIn: page,
}) => {
  const header = page.getByRole('banner', { includeHidden: true });
  const saving = header.getByText('Saving…', { exact: true });
  const name = uniqueName('Saving');
  const board = await createBoard(page, name);
  const date = await today(page);

  await expect(saving).toHaveCount(0);

  const releaseRecording = await holdNextRequest(page, EntryService.method.createEntry);

  await recordButton(board, '1 session', name).click();

  await expect(saving).toBeVisible();

  releaseRecording();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
  await expect(saving).toHaveCount(0);

  const releaseColor = await holdNextRequest(page, BoardService.method.updateBoard);

  await openBoardAction(page, name, 'Change color');
  await page.getByRole('radio', { name: 'Amber', exact: true }).click();

  await expect(saving).toBeVisible();

  releaseColor();

  await expect(board).toHaveAttribute('data-board-color', 'amber');
  await expect(saving).toHaveCount(0);
  await page.keyboard.press('Escape');

  const releaseArchive = await holdNextRequest(page, BoardService.method.archiveBoard);

  await openBoardAction(page, name, 'Archive');

  await expect(saving).toBeVisible();

  releaseArchive();

  await expect(board).toHaveCount(0);
  await expect(saving).toHaveCount(0);
});

test('a failed save does not leave Saving… in the header', async ({ signedIn: page }) => {
  const name = uniqueName('Failed save');
  const board = await createBoard(page, name);

  await failNextRequest(page, EntryService.method.createEntry);
  await recordButton(board, '1 session', name).click();

  await expect(page.getByRole('alert').filter({ hasText: 'Not confirmed' })).toBeVisible();
  await expect(
    page.getByRole('banner', { includeHidden: true }).getByText('Saving…', { exact: true }),
  ).toHaveCount(0);
});

test('a recording confirmation names the amount and board and disappears after 4 seconds', async ({
  signedIn: page,
}) => {
  await page.clock.install();
  await page.reload();

  const name = uniqueName('Toast');
  const board = await createBoard(page, name, { unit: 'km', amount: '2.5' });
  const confirmation = page.getByRole('status').filter({ hasText: /^Recorded /u });

  await recordButton(board, '2.5 km', name).click();

  await expect(confirmation).toHaveText(`Recorded +2.5 km on ${name}.`);

  await page.clock.runFor(3500);

  await expect(confirmation).toBeVisible();

  await page.clock.runFor(1000);

  await expect(confirmation).toHaveCount(0);
});

test('a failed recording stays as Not confirmed with a retry that records once', async ({
  signedIn: page,
}) => {
  await page.clock.install();
  await page.reload();

  const name = uniqueName('Not confirmed');
  const board = await createBoard(page, name);
  const failure = page.getByRole('alert').filter({ hasText: 'Not confirmed' });
  const date = await today(page);

  await failNextRequest(page, EntryService.method.createEntry);
  await recordButton(board, '1 session', name).click();

  await expect(failure).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /^Recorded /u })).toHaveCount(0);

  await page.clock.runFor(10_000);

  await expect(failure).toBeVisible();

  await failure.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(failure).toHaveCount(0);
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
});

test('a new workspace shows empty Activities and Archive screens', async ({ page }) => {
  await signIn(page, newAccount('Empty'));

  await expect(
    page.getByRole('heading', { name: 'No activity boards yet', level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'New activity board', exact: true }).first(),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Archive', exact: true }).filter({ visible: true }).click();

  await expect(page.getByRole('heading', { name: 'Nothing archived', level: 2 })).toBeVisible();
});

test('boards show a loading state, and a failed load offers a retry', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Loaded');

  await createBoard(page, name);

  const release = await holdNextRequest(page, BoardService.method.listBoards);

  await page.reload();

  await expect(page.getByLabel('Loading your boards', { exact: true })).toHaveAttribute(
    'aria-busy',
    'true',
  );
  await expect(boardCard(page, name)).toHaveCount(0);

  release();

  await expect(boardCard(page, name)).toBeVisible();

  const restore = await failRequests(page, BoardService.method.listBoards);

  await page.reload();

  const failure = page.getByRole('alert').filter({ hasText: 'Your boards could not be loaded.' });

  await expect(failure).toBeVisible();

  await restore();
  await failure.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(boardCard(page, name)).toBeVisible();
  await expect(failure).toHaveCount(0);
});
