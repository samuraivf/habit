import { BoardService } from '@gen/habit/v1/board_pb';
import { EntryService } from '@gen/habit/v1/entry_pb';
import { SessionService } from '@gen/habit/v1/session_pb';
import type { Locator, Page } from '@playwright/test';

import {
  boardCard,
  boardFormField,
  chooseUnit,
  createBoard,
  entries,
  entryEditor,
  fillTarget,
  openBoardAction,
  openBoardForm,
  openDay,
  openTargetForm,
  recordButton,
  recordedEntries,
  saveEntry,
  startCorrection,
  targetAmount,
  uniqueName,
} from '../support/boards';
import { busyTimes, watchBusyText } from '../support/busy';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { openSettings, weekStartOption } from '../support/identity';
import {
  countRequests,
  failNextRequest,
  holdAndFailNextRequest,
  holdNextRequest,
  loseNextResponse,
} from '../support/network';

function hiddenBoardCard(page: Page, name: string): Locator {
  return page.getByRole('article', { name, exact: true, includeHidden: true });
}

test('a rename submitted again while the first saves keeps the last name', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Rename');
  const first = uniqueName('First');
  const last = uniqueName('Last');

  await createBoard(page, name);

  const release = await holdNextRequest(page, BoardService.method.updateBoard);

  await openBoardAction(page, name, 'Rename');

  const dialog = page.getByRole('dialog', { name: 'Rename board', exact: true });
  const field = dialog.getByRole('textbox', { name: 'Name', exact: true });

  await field.fill(first);
  await dialog.getByRole('button', { name: 'Save name', exact: true }).click();

  await expect(dialog.getByRole('button', { name: 'Saving…', exact: true })).toBeVisible();
  await expect(field).toBeEditable();

  await field.fill(last);
  await dialog.getByRole('button', { name: 'Saving…', exact: true }).click();

  release();

  await expect(dialog).toHaveCount(0);
  await expect(boardCard(page, last)).toBeVisible();

  await page.reload();

  await expect(boardCard(page, last)).toBeVisible();
  await expect(boardCard(page, first)).toHaveCount(0);
});

test('a rename edited while it saves stays open and says the earlier name was saved', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Rename');
  const first = uniqueName('First');
  const edited = uniqueName('Edited');

  await createBoard(page, name);

  const release = await holdNextRequest(page, BoardService.method.updateBoard);

  await openBoardAction(page, name, 'Rename');

  const dialog = page.getByRole('dialog', { name: 'Rename board', exact: true });
  const field = dialog.getByRole('textbox', { name: 'Name', exact: true });

  await field.fill(first);
  await dialog.getByRole('button', { name: 'Save name', exact: true }).click();
  await field.fill(edited);

  release();

  await expect(
    dialog.getByText('The earlier name was saved. Save again to keep this one.', { exact: true }),
  ).toBeVisible();
  await expect(field).toHaveValue(edited);
  await expect(hiddenBoardCard(page, first)).toHaveCount(1);

  await dialog.getByRole('button', { name: 'Save name', exact: true }).click();

  await expect(dialog).toHaveCount(0);

  await page.reload();

  await expect(boardCard(page, edited)).toBeVisible();
});

test('a board form edited while it creates says what it created and waits for another submit', async ({
  signedIn: page,
}) => {
  const first = uniqueName('First');
  const second = uniqueName('Second');
  const release = await holdNextRequest(page, BoardService.method.createBoard);
  const dialog = await openBoardForm(page);
  const field = boardFormField(dialog, 'Name');

  await field.fill(first);
  await chooseUnit(page, dialog, 'sessions');
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(dialog.getByRole('button', { name: 'Creating…', exact: true })).toBeVisible();

  await field.fill(second);
  await dialog.getByRole('button', { name: 'Creating…', exact: true }).click();

  release();

  await expect(
    dialog.getByText(`“${first}” was created. Create board again to also add this one.`, {
      exact: true,
    }),
  ).toBeVisible();
  await expect(field).toHaveValue(second);
  await expect(hiddenBoardCard(page, first)).toHaveCount(1);
  await expect(hiddenBoardCard(page, second)).toHaveCount(0);

  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(dialog).toHaveCount(0);

  await page.reload();

  await expect(boardCard(page, first)).toHaveCount(1);
  await expect(boardCard(page, second)).toHaveCount(1);
});

test('a correction submitted again while the first saves keeps the last amount', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Correction');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);
  const amount = await startCorrection(details);
  const release = await holdNextRequest(page, EntryService.method.updateEntry);

  await amount.fill('0.75');
  await saveEntry(details);

  await expect(
    entryEditor(details).getByRole('button', { name: 'Saving…', exact: true }),
  ).toBeVisible();

  await amount.fill('2');
  await entryEditor(details).getByRole('button', { name: 'Saving…', exact: true }).click();

  release();

  await expect(entryEditor(details)).toHaveCount(0);
  await expect(details).toHaveAccessibleDescription('2 hours · 1 entry');

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toHaveAccessibleName(/2 hours, 1 entry$/u);
});

test('removing an entry while its correction saves removes it after the save', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Remove');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);
  const amount = await startCorrection(details);
  const release = await holdNextRequest(page, EntryService.method.updateEntry);

  await amount.fill('0.75');
  await saveEntry(details);
  await entryEditor(details).getByRole('button', { name: 'Cancel', exact: true }).click();
  await details
    .getByRole('button', { name: /^Remove entry of /u })
    .first()
    .click();

  release();

  await expect(entries(details)).toHaveCount(0);
  await expect(details).toHaveAccessibleDescription('0 hours · no entries yet');

  await page.reload();

  await expect(recordedEntries(board, 0, date)).toBeVisible();
});

test('cancelling a correction while it saves shows the saved amount without asking to save again', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Cancel');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);
  const amount = await startCorrection(details);
  const release = await holdNextRequest(page, EntryService.method.updateEntry);

  await amount.fill('0.75');
  await saveEntry(details);
  await entryEditor(details).getByRole('button', { name: 'Cancel', exact: true }).click();

  release();

  await expect(details).toHaveAccessibleDescription('0.75 hours · 1 entry');
  await expect(entries(details)).toContainText('0.75 hours');
  await expect(
    details.getByText('The earlier amount was saved. Save again to keep this one.', {
      exact: true,
    }),
  ).toHaveCount(0);
});

test('removing a target while a target change saves removes it after the save', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Target');
  const board = await createBoard(page, name);
  const first = await openTargetForm(page, name);

  await fillTarget(first, { period: 'Week', amount: '4', applyToCurrentPeriod: true });
  await first.getByRole('button', { name: 'Save target', exact: true }).click();
  await expect(first).toHaveCount(0);

  const dialog = await openTargetForm(page, name);
  const release = await holdNextRequest(page, BoardService.method.setBoardTarget);

  await fillTarget(dialog, { period: 'Week', amount: '6', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();
  await dialog.getByRole('button', { name: 'Remove target', exact: true }).click();

  release();

  await expect(dialog).toHaveCount(0);
  await expect(board.getByRole('progressbar')).toHaveCount(0);

  await page.reload();

  await expect(board.getByRole('button', { name: 'Set target', exact: true })).toBeVisible();
});

test('a failed target save with a later submit queued keeps the latest values and sends them only on retry', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Target');
  const board = await createBoard(page, name);
  const dialog = await openTargetForm(page, name);
  const sent = countRequests(page, BoardService.method.setBoardTarget);
  const release = await holdAndFailNextRequest(page, BoardService.method.setBoardTarget);

  await fillTarget(dialog, { period: 'Week', amount: '4', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();
  await targetAmount(dialog).fill('6');
  await dialog.getByRole('button', { name: /^(Save target|Saving…)$/u }).click();

  release();

  await expect(dialog.getByRole('alert')).toHaveText(
    'The target change was not confirmed. Try again.',
  );
  await expect(targetAmount(dialog)).toHaveValue('6');
  expect(sent()).toBe(1);

  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  expect(sent()).toBe(2);

  await page.reload();

  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 6 sessions per week', exact: true }),
  ).toBeVisible();
});

test('a failed week start change followed by another change of it saves the later one', async ({
  signedIn: page,
}) => {
  const settings = await openSettings(page);
  const release = await holdAndFailNextRequest(page, SessionService.method.updateWorkspace);

  await weekStartOption(settings, 'Sunday').click();

  await expect(settings.getByText('Saving…', { exact: true })).toBeVisible();
  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();

  await weekStartOption(settings, 'Saturday').click();

  release();

  await expect(settings.getByText('Saved', { exact: true })).toBeVisible();
  await expect(weekStartOption(settings, 'Saturday')).toBeChecked();
  await expect(settings.getByRole('alert')).toHaveCount(0);

  await page.reload();

  await expect(weekStartOption(settings, 'Saturday')).toBeChecked();
});

test('a failed week start change while a timezone change saves keeps the timezone and retries the week start', async ({
  signedIn: page,
}) => {
  const settings = await openSettings(page);
  const zone = settings.getByRole('combobox', { name: /^Timezone /u });
  const release = await holdAndFailNextRequest(page, SessionService.method.updateWorkspace);

  await weekStartOption(settings, 'Sunday').click();
  await zone.click();
  await page.getByRole('combobox', { name: 'Search timezones' }).fill('kyiv');
  await page.getByRole('option', { name: /^Europe\/Kyiv/u }).click();

  release();

  await expect(settings.getByRole('alert')).toContainText('Your change was not saved.');
  await expect(weekStartOption(settings, 'Monday')).toBeChecked();
  await expect(zone).toHaveAccessibleName(/^Timezone Europe\/Kyiv /u);
  await expect(settings.getByText('Saved', { exact: true })).toHaveCount(0);

  await settings.getByRole('button', { name: 'Try again', exact: true }).click();

  await expect(settings.getByText('Saved', { exact: true })).toBeVisible();
  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();
  await expect(settings.getByRole('alert')).toHaveCount(0);

  await page.reload();

  await expect(weekStartOption(settings, 'Sunday')).toBeChecked();
  await expect(zone).toHaveAccessibleName(/^Timezone Europe\/Kyiv /u);
});

test('a board creation whose response is lost creates one board when submitted again', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Lost');

  await loseNextResponse(page, BoardService.method.createBoard);

  const dialog = await openBoardForm(page);

  await boardFormField(dialog, 'Name').fill(name);
  await chooseUnit(page, dialog, 'sessions');
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'The board was not confirmed. Submit again to retry; it will not be created twice.',
  );

  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(dialog).toHaveCount(0);

  await page.reload();

  await expect(boardCard(page, name)).toHaveCount(1);
});

test('a slow rename shows Saving… after about 300 ms and keeps it about 500 ms', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Slow');

  await createBoard(page, name);

  const release = await holdNextRequest(page, BoardService.method.updateBoard);

  await watchBusyText(page, 'Saving…');
  await openBoardAction(page, name, 'Rename');

  const dialog = page.getByRole('dialog', { name: 'Rename board', exact: true });

  await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(uniqueName('Renamed'));
  await dialog.getByRole('button', { name: 'Save name', exact: true }).click();

  await expect(dialog.getByRole('button', { name: 'Saving…', exact: true })).toBeVisible();

  release();

  await expect(dialog).toHaveCount(0);

  const times = await busyTimes(page);

  expect((times.shown ?? 0) - (times.submitted ?? 0)).toBeGreaterThanOrEqual(250);
  expect((times.hidden ?? 0) - (times.shown ?? 0)).toBeGreaterThanOrEqual(450);
});

test('choosing the saved week start after a failed change clears the failure', async ({
  signedIn: page,
}) => {
  const settings = await openSettings(page);

  await failNextRequest(page, SessionService.method.updateWorkspace);
  await weekStartOption(settings, 'Sunday').click();

  await expect(settings.getByRole('alert')).toContainText('Your change was not saved.');
  await expect(weekStartOption(settings, 'Monday')).toBeChecked();

  await weekStartOption(settings, 'Monday').click();

  await expect(settings.getByRole('alert')).toHaveCount(0);
});
