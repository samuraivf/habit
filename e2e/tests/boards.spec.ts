import { BoardService } from '@gen/habit/v1/board_pb';

import {
  boardCard,
  boardFormField,
  chooseUnit,
  createBoard,
  dayCell,
  openBoardAction,
  openBoardForm,
  recordButton,
  recordedEntries,
  uniqueName,
  unitField,
} from '../support/boards';
import { shortDayName, today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { openSection } from '../support/identity';
import { expectBelow } from '../support/layout';
import { loseNextResponse } from '../support/network';

test('invalid board fields show their errors next to each field and focus the first', async ({
  signedIn: page,
}) => {
  const dialog = await openBoardForm(page);
  const name = boardFormField(dialog, 'Name');
  const unit = unitField(dialog);
  const amount = boardFormField(dialog, 'Amount per tap');

  await name.fill('Study <3');
  await chooseUnit(page, dialog, 'hours');
  await amount.fill('25');
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  const nameRule = "Use letters, numbers, spaces and - ' & . , ( ) +";
  const amountRule = 'Use at most 24 hours.';

  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleErrorMessage(nameRule);
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(amount).toHaveAccessibleErrorMessage(amountRule);
  await expect(unit).not.toHaveAttribute('aria-invalid', 'true');
  await expectBelow(name, dialog.getByText(nameRule, { exact: true }));
  await expectBelow(amount, dialog.getByText(amountRule, { exact: true }));

  const boardName = uniqueName('Validated');

  await name.fill(boardName);
  await amount.fill('1.25');
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(recordButton(boardCard(page, boardName), '1.25 hours', boardName)).toBeVisible();
});

test('the amount per tap accepts the day maximum of its unit and rejects more', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Largest');
  const dialog = await openBoardForm(page);
  const amount = boardFormField(dialog, 'Amount per tap');
  const date = await today(page);

  await boardFormField(dialog, 'Name').fill(name);
  await chooseUnit(page, dialog, 'steps');
  await amount.fill('200001');
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  await expect(amount).toHaveAccessibleErrorMessage('Use at most 200,000 steps.');
  await expect(boardCard(page, name)).toHaveCount(0);

  await amount.fill('200000');
  await dialog.getByRole('button', { name: 'Create board', exact: true }).click();

  const board = boardCard(page, name);

  await recordButton(board, '200,000 steps', name).click();

  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
  await expect(recordButton(board, '200,000 steps', name)).toBeDisabled();
  await expect(
    board.getByText('A day holds at most 200,000 steps.', { exact: true }),
  ).toBeVisible();
});

test('the creation dialog keeps its draft and returns focus to its trigger', async ({
  signedIn: page,
}) => {
  const trigger = page.getByRole('button', { name: 'New activity board', exact: true }).first();
  const dialog = await openBoardForm(page);
  const name = boardFormField(dialog, 'Name');

  await expect(name).toBeFocused();
  await expect(dialog).toBeInViewport();

  await name.fill('My next activity');
  await page.keyboard.press('Escape');

  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();

  await expect(name).toHaveValue('My next activity');
});

test('a board color persists and reaches another device', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  const name = uniqueName('Color');
  const board = await createBoard(page, name, { color: 'Violet' });

  await expect(board).toHaveAttribute('data-board-color', 'violet');

  await openBoardAction(page, name, 'Change color');

  const dialog = page.getByRole('dialog', { name: `Color for ${name}`, exact: true });

  await dialog.getByRole('radio', { name: 'Amber', exact: true }).click();

  await expect(board).toHaveAttribute('data-board-color', 'amber');

  const other = await openDevice(alice);

  await expect(boardCard(other, name)).toHaveAttribute('data-board-color', 'amber');
});

test('a lost color save response reports an unconfirmed result and shows the saved color', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Unconfirmed color');
  const board = await createBoard(page, name);

  await openBoardAction(page, name, 'Change color');

  const dialog = page.getByRole('dialog', { name: `Color for ${name}`, exact: true });

  await loseNextResponse(page, BoardService.method.updateBoard);
  await dialog.getByRole('radio', { name: 'Amber', exact: true }).click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'The color change was not confirmed. Check the selected color or try again.',
  );

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(board).toHaveAttribute('data-board-color', 'amber');
});

test('a renamed board keeps its history and reaches another device', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  const name = uniqueName('Before');
  const renamed = uniqueName('After');
  const board = await createBoard(page, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await openBoardAction(page, name, 'Rename');

  const dialog = page.getByRole('dialog', { name: 'Rename board', exact: true });

  await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill(renamed);
  await dialog.getByRole('button', { name: 'Save name', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(recordedEntries(boardCard(page, renamed), 1, date)).toBeVisible();

  const other = await openDevice(alice);

  await expect(recordedEntries(boardCard(other, renamed), 1, date)).toBeVisible();
  await expect(boardCard(other, name)).toHaveCount(0);
});

test('a changed amount per tap applies to new taps only and reaches another device', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  const name = uniqueName('Tap');
  const board = await createBoard(page, name, { unit: 'hours', amount: '1' });
  const date = await today(page);

  await recordButton(board, '1 hour', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await openBoardAction(page, name, 'Change amount per tap');

  const dialog = page.getByRole('dialog', { name: `Amount per tap for ${name}`, exact: true });

  await dialog.getByRole('textbox', { name: 'Amount per tap', exact: true }).fill('0.5');
  await dialog.getByRole('button', { name: 'Save amount', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  await recordButton(board, '0.5 hours', name).click();
  await expect(dayCell(board, date, date)).toHaveAccessibleName(
    `${shortDayName(date, date)}: 1.5 hours, 2 entries`,
  );

  const other = await openDevice(alice);

  await expect(recordButton(boardCard(other, name), '0.5 hours', name)).toBeVisible();
});

test('an archived board is read-only until it is restored', async ({ signedIn: page }) => {
  const name = uniqueName('Archived');
  const board = await createBoard(page, name);
  const date = await today(page);

  await recordButton(board, '1 session', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  await openBoardAction(page, name, 'Archive');

  await expect(board).toHaveCount(0);

  await openSection(page, 'Archive');

  await expect(board.getByText('Read-only', { exact: true })).toBeVisible();
  await expect(board.getByRole('button', { name: /^Add /u })).toHaveCount(0);
  await expect(board.getByRole('button', { name: /^Board actions/u })).toHaveCount(0);

  await board.getByRole('button', { name: `Restore ${name}`, exact: true }).click();

  await expect(board).toHaveCount(0);

  await openSection(page, 'Activities');

  await expect(recordButton(board, '1 session', name)).toBeEnabled();
  await expect(recordedEntries(board, 1, date)).toBeVisible();
});
