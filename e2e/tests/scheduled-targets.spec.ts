import { createBoard, fillTarget, openTargetForm, uniqueName } from '../support/boards';
import { addDays, dayName, shortDayName, today, weekStart } from '../support/calendar';
import { expect, test } from '../support/fixtures';

test('removing a target from the next period keeps it now and shows the scheduled removal', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Scheduled removal');
  const date = await today(page);
  const nextWeek = addDays(weekStart(date), 7);
  const board = await createBoard(page, name);
  const first = await openTargetForm(page, name);

  await fillTarget(first, { period: 'Week', amount: '4', applyToCurrentPeriod: true });
  await first.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(first).toHaveCount(0);

  const removal = await openTargetForm(page, name);

  await removal.getByRole('button', { name: 'Remove target', exact: true }).click();

  await expect(removal).toHaveCount(0);
  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 4 sessions per week', exact: true }),
  ).toHaveAttribute('aria-valuetext', '0% of 4 sessions per week');
  await expect(
    board.getByText(`No target from ${shortDayName(nextWeek, date)}`, { exact: true }),
  ).toBeVisible();

  await page.reload();

  const reopened = await openTargetForm(page, name);

  await expect(reopened).toHaveAccessibleDescription(
    `Current: 4 sessions per week · No target from ${dayName(nextWeek, date)}`,
  );
});

test('applying a change to the current period replaces a scheduled change', async ({
  signedIn: page,
}) => {
  const name = uniqueName('Replaced schedule');
  const board = await createBoard(page, name, { unit: 'km', amount: '1' });
  const first = await openTargetForm(page, name);

  await fillTarget(first, { period: 'Week', amount: '5', applyToCurrentPeriod: true });
  await first.getByRole('button', { name: 'Save target', exact: true }).click();

  const scheduled = await openTargetForm(page, name);

  await fillTarget(scheduled, { period: 'Month', amount: '30', applyToCurrentPeriod: false });
  await scheduled.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(scheduled).toHaveCount(0);

  const check = await openTargetForm(page, name);

  await expect(check).toHaveAccessibleDescription(
    /^Current: 5 km per week · From .+: 30 km per month$/u,
  );

  await fillTarget(check, { period: 'Week', amount: '8', applyToCurrentPeriod: true });
  await check.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(check).toHaveCount(0);
  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 8 km per week', exact: true }),
  ).toHaveAttribute('aria-valuetext', '0% of 8 km per week');

  await page.reload();

  const reopened = await openTargetForm(page, name);

  await expect(reopened).toHaveAccessibleDescription('Current: 8 km per week');
});
