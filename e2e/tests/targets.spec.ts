import {
  applyToCurrentPeriod,
  boardCard,
  choosePeriod,
  createBoard,
  fillTarget,
  openBoardAction,
  openTargetForm,
  recordButton,
  recordedEntries,
  recordOn,
  targetAmount,
  totals,
  uniqueName,
} from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';

test('a target for the current period shows progress until it is met', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Run');
  const board = await createBoard(page, name, { unit: 'km', amount: '2.5' });
  const dialog = await openTargetForm(page, name);

  await expect(dialog).toHaveAccessibleDescription('No target yet');

  await fillTarget(dialog, { period: 'Week', amount: '5', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);

  const progress = board.getByRole('progressbar', {
    name: 'Progress toward 5 km per week',
    exact: true,
  });

  await expect(progress).toHaveAttribute('aria-valuetext', '0% of 5 km per week');

  await recordButton(board, '2.5 km', name).click();

  await expect(progress).toHaveAttribute('aria-valuetext', '50% of 5 km per week');
  await expect(board.getByText('2.5 km this week · 50%', { exact: true })).toBeVisible();

  await recordButton(board, '2.5 km', name).click();

  await expect(board.getByText('Target met · 5 km this week', { exact: true })).toBeVisible();

  await page.reload();

  await expect(progress).toHaveAttribute('aria-valuetext', 'Target met: 5 km per week');
});

test('a changed target starts with the next period by default', async ({ signedIn: page }) => {
  const name = uniqueName('Swim');
  const board = await createBoard(page, name, { unit: 'laps', amount: '1' });
  const first = await openTargetForm(page, name);

  await fillTarget(first, { period: 'Month', amount: '20', applyToCurrentPeriod: true });
  await first.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(first).toHaveCount(0);

  const second = await openTargetForm(page, name);

  await expect(second).toHaveAccessibleDescription('Current: 20 laps per month');
  await expect(applyToCurrentPeriod(second)).not.toBeChecked();

  await targetAmount(second).fill('30');
  await second.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(second).toHaveCount(0);
  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 20 laps per month', exact: true }),
  ).toHaveAttribute('aria-valuetext', '0% of 20 laps per month');
  await expect(board.getByText(/^From .+: 30 laps per month$/u)).toBeVisible();

  const reopened = await openTargetForm(page, name);

  await expect(reopened).toHaveAccessibleDescription(
    /^Current: 20 laps per month · From .+: 30 laps per month$/u,
  );
});

test('removing a target for the current period too removes its progress', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Walk');
  const board = await createBoard(page, name, { unit: 'km', amount: '1' });
  const first = await openTargetForm(page, name);
  const date = await today(page);

  await fillTarget(first, { period: 'Week', amount: '5', applyToCurrentPeriod: true });
  await first.getByRole('button', { name: 'Save target', exact: true }).click();
  await recordButton(board, '1 km', name).click();

  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 5 km per week', exact: true }),
  ).toHaveAttribute('aria-valuetext', '20% of 5 km per week');

  const removal = await openTargetForm(page, name);

  await applyToCurrentPeriod(removal).click();
  await removal.getByRole('button', { name: 'Remove target', exact: true }).click();

  await expect(removal).toHaveCount(0);
  await expect(board.getByRole('progressbar')).toHaveCount(0);
  await expect(board.getByText('No target yet', { exact: true })).toBeVisible();

  await page.reload();

  await expect(recordedEntries(board, 1, date)).toBeVisible();
  await expect(board.getByRole('progressbar')).toHaveCount(0);

  const reopened = await openTargetForm(page, name);

  await expect(reopened).toHaveAccessibleDescription('No target yet');
});

test('period totals compare the current period with the previous one', async ({
  signedIn: page,
}) => {
  await page.clock.install({ time: new Date('2026-11-18T12:00:00Z') });
  await page.reload();

  const name = uniqueName('Read');
  const board = await createBoard(page, name, { unit: 'pages', amount: '10' });
  const date = '2026-11-18';
  const region = totals(board, name);

  await recordButton(board, '10 pages', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();
  await recordOn(page, board, name, '10 pages', '2026-11-17', date);
  await recordOn(page, board, name, '10 pages', '2026-11-17', date);
  await recordOn(page, board, name, '10 pages', '2026-11-09', date);

  await choosePeriod(region, 'Week');

  await expect(
    region.getByText('Week of Mon 16 Nov 2026: 30 pages this week · 10 pages last week', {
      exact: true,
    }),
  ).toBeVisible();

  await choosePeriod(region, 'Year');

  await expect(
    region.getByText('2026: 40 pages this year · 0 pages last year', { exact: true }),
  ).toBeVisible();
});

test('the totals period stays where it was put after a target is set', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Study');
  const board = await createBoard(page, name, { unit: 'hours', amount: '1' });
  const region = totals(board, name);

  await choosePeriod(region, 'Year');

  const dialog = await openTargetForm(page, name);

  await fillTarget(dialog, { period: 'Month', amount: '40', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(region.getByRole('radio', { name: 'Year', exact: true })).toBeChecked();
  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 40 hours per month', exact: true }),
  ).toHaveAttribute('aria-valuetext', '0% of 40 hours per month');
});

test('a target draft survives the board being archived on another device', async ({
  signedIn: page,
  alice,
  openDevice,
}) => {
  const name = uniqueName('Archived target');

  await createBoard(page, name);

  const other = await openDevice(alice);
  const dialog = await openTargetForm(page, name);

  await fillTarget(dialog, { period: 'Week', amount: '3', applyToCurrentPeriod: false });

  await openBoardAction(other, name, 'Archive');
  await expect(boardCard(other, name)).toHaveCount(0);

  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'This board was archived on another device. Restore it from the archive to change it.',
  );
  await expect(targetAmount(dialog)).toHaveValue('3');
});
