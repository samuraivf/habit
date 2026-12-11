import { BoardService } from '@gen/habit/v1/board_pb';

import {
  applyToCurrentPeriod,
  boardActions,
  boardFormField,
  createBoard,
  dayCell,
  entries,
  fillTarget,
  openBoardAction,
  openBoardForm,
  openDay,
  openTargetForm,
  recordButton,
  recordedEntries,
  targetAmount,
  uniqueName,
  unitField,
} from '../support/boards';
import { addDays, shortDayName, today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { signInAgainInPopup } from '../support/identity';
import { expectNoHorizontalScroll, expectNoInnerHorizontalScroll } from '../support/layout';
import { failNextRequest } from '../support/network';

test('the target is set and changed from the board, not from its menu', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Menu');
  const board = await createBoard(page, name);
  const menu = await boardActions(page, name);

  await expect(menu.getByRole('menuitem')).toHaveText([
    'Change color',
    'Rename',
    'Change amount per tap',
    'Archive',
  ]);

  await page.keyboard.press('Escape');

  const dialog = await openTargetForm(page, name);

  await expect(applyToCurrentPeriod(dialog)).toBeChecked();

  await fillTarget(dialog, { period: 'Week', amount: '3', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(
    board.getByRole('button', { name: `Change target for ${name}`, exact: true }),
  ).toBeVisible();
  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 3 sessions per week', exact: true }),
  ).toBeVisible();
});

test('the new board dialog asks for name, unit, amount and color without a target', async ({
  signedIn: page,
}) => {
  const dialog = await openBoardForm(page);

  await expect(boardFormField(dialog, 'Name')).toBeVisible();
  await expect(unitField(dialog)).toHaveText('Choose a unit');
  await expect(boardFormField(dialog, 'Amount per tap')).toHaveValue('1');
  await expect(dialog.getByRole('radio')).toHaveCount(6);
  await expect(dialog.getByRole('radio', { checked: true })).toHaveCount(1);
  await expect(dialog.getByText(/target/iu)).toHaveCount(0);
});

test('the day dialog records into its own day, not the chosen day', async ({ signedIn: page }) => {
  const name = uniqueName('Day record');
  const board = await createBoard(page, name);
  const date = await today(page);
  const yesterday = addDays(date, -1);
  const short = shortDayName(yesterday, date);
  const details = await openDay(page, board, yesterday, date);

  await expect(details).toHaveAccessibleDescription('0 sessions · no entries');

  await recordButton(details, '1 session', name).click();

  await expect(details).toHaveAccessibleDescription('1 session · 1 entry');
  await expect(entries(details)).toHaveCount(1);

  await page.keyboard.press('Escape');

  await expect(details).toHaveCount(0);
  await expect(dayCell(board, yesterday, date)).toHaveAccessibleName(
    `${short}: 1 session, 1 entry`,
  );
  await expect(dayCell(board, date, date)).toHaveAccessibleName(
    `${shortDayName(date, date)}: nothing recorded`,
  );
  await expect(recordedEntries(board, 0, date)).toBeVisible();

  await page.reload();

  await expect(dayCell(board, yesterday, date)).toHaveAccessibleName(
    `${short}: 1 session, 1 entry`,
  );
});

test('arrow keys move between days in the grid', async ({ signedIn: page }) => {
  const name = uniqueName('Keys');
  const board = await createBoard(page, name);
  const date = await today(page);
  const yesterday = dayCell(board, addDays(date, -1), date);
  const lastWeek = dayCell(board, addDays(date, -8), date);

  await yesterday.focus();
  await page.keyboard.press('ArrowLeft');

  await expect(lastWeek).toBeFocused();

  await page.keyboard.press('ArrowRight');

  await expect(yesterday).toBeFocused();
});

test('an expired session hides the open target dialog and keeps its draft through sign-in', async ({
  signedIn: page,
  context,
  alice,
}) => {
  const name = uniqueName('Expired target');
  const board = await createBoard(page, name);
  const dialog = await openTargetForm(page, name);

  await fillTarget(dialog, { period: 'Month', amount: '7', applyToCurrentPeriod: true });
  await context.clearCookies();
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(page.getByRole('alert').filter({ hasText: /^Session expired\./u })).toBeVisible();
  await expect(dialog).toHaveCount(0);

  await signInAgainInPopup(page, alice);

  await expect(targetAmount(dialog)).toHaveValue('7');
  await expect(dialog.getByRole('radio', { name: 'Month', exact: true })).toBeChecked();

  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 7 sessions per month', exact: true }),
  ).toHaveAttribute('aria-valuetext', '0% of 7 sessions per month');
});

test('after a failed target removal, saving keeps the newly entered target', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Failed removal');
  const board = await createBoard(page, name);
  const first = await openTargetForm(page, name);

  await fillTarget(first, { period: 'Week', amount: '4', applyToCurrentPeriod: true });
  await first.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(first).toHaveCount(0);

  const dialog = await openTargetForm(page, name);

  await failNextRequest(page, BoardService.method.setBoardTarget);
  await fillTarget(dialog, { period: 'Week', amount: '4', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Remove target', exact: true }).click();

  await expect(dialog.getByRole('alert')).toBeVisible();

  await targetAmount(dialog).fill('6');
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);

  await page.reload();

  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 6 sessions per week', exact: true }),
  ).toHaveAttribute('aria-valuetext', '0% of 6 sessions per week');
});

for (const width of [320, 1920]) {
  test(`dialogs and the recording toast fit a ${String(width)} px wide screen`, async ({
    signedIn: page,
  }) => {
    await page.setViewportSize({ width, height: 800 });

    const name = uniqueName('A long activity name that wraps on a narrow screen.');
    const board = await createBoard(page, name, { unit: 'kilometresonfoot' });
    const date = await today(page);

    await recordButton(board, '1 kilometresonfoot', name).click();

    const toast = page.getByRole('status').filter({ hasText: /^Recorded /u });

    await expect(toast).toBeInViewport({ ratio: 1 });
    await expectNoInnerHorizontalScroll(toast);
    await expectNoHorizontalScroll(page);

    await openBoardAction(page, name, 'Change color');

    const color = page.getByRole('dialog', { name: `Color for ${name}`, exact: true });

    await expect(color).toBeInViewport({ ratio: 1 });
    await expectNoInnerHorizontalScroll(color);
    await expectNoHorizontalScroll(page);
    await page.keyboard.press('Escape');

    const target = await openTargetForm(page, name);

    await expect(target).toBeInViewport({ ratio: 1 });
    await expectNoInnerHorizontalScroll(target);
    await expectNoHorizontalScroll(page);
    await page.keyboard.press('Escape');

    const details = await openDay(page, board, date, date);

    await expect(details).toBeInViewport({ ratio: 1 });
    await expectNoInnerHorizontalScroll(details);
    await expectNoHorizontalScroll(page);
  });
}

for (const width of [320, 1920]) {
  test(`the sign-in screen fits a ${String(width)} px wide screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');

    await expect(
      page.getByRole('heading', { name: 'Free time, planned.', level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Sign in with Google', exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);
  });
}
