import { createBoard, openDay, recordButton, recordedEntries, uniqueName } from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { expectNoHorizontalScroll } from '../support/layout';

const widths = [320, 375, 414, 768, 1024, 1280, 1440, 1920];
const pages = ['/', '/archive', '/settings'];

for (const width of widths) {
  for (const path of pages) {
    test(`${path} fits a ${String(width)} px wide screen`, async ({ signedIn: page }) => {
      await page.setViewportSize({ width, height: 900 });

      await createBoard(page, uniqueName('A long activity name that wraps on a narrow screen.'), {
        unit: 'kilometresonfoot',
        amount: '10000',
      });

      await page.goto(path);

      await expect(page.getByRole('main')).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  }

  test(`the board form fits a ${String(width)} px wide screen`, async ({ signedIn: page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('button', { name: 'New activity board', exact: true }).first().click();

    await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);
  });
}

test('a phone can record and correct a long board with touch targets of at least 24 px', async ({
  signedIn: page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });

  const name = uniqueName('A very long activity name for a narrow screen');
  const unit = 'kilometresonfoot';
  const board = await createBoard(page, name, { unit, amount: '10000' });
  const record = recordButton(board, `10,000 ${unit}`, name);
  const date = await today(page);

  await expect(record).toBeInViewport();

  await record.click();

  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const recordBox = await record.boundingBox();

  expect(recordBox?.height).toBeGreaterThanOrEqual(24);

  const details = await openDay(page, board, date, date);

  await expect(details.locator(':focus')).toHaveCount(1);

  const correct = details.getByRole('button', { name: /^Correct amount of /u });
  const remove = details.getByRole('button', { name: /^Remove entry of /u });

  await expect(correct).toBeInViewport();
  await expect(remove).toBeInViewport();

  const boxes = await Promise.all([correct.boundingBox(), remove.boundingBox()]);

  for (const box of boxes) {
    expect(box?.height).toBeGreaterThanOrEqual(24);
    expect(box?.width).toBeGreaterThanOrEqual(24);
  }

  await expectNoHorizontalScroll(page);
});

test('the grid keeps weekday labels aligned with their rows', async ({ signedIn: page }) => {
  const board = await createBoard(page, uniqueName('Layout'));
  const grid = board.getByRole('group', { name: /: the last 12 months, one square per day\./u });
  const label = await board.getByText('Fri', { exact: true }).boundingBox();
  const cell = await grid.getByRole('button').nth(4).boundingBox();

  expect(label).not.toBeNull();
  expect(cell).not.toBeNull();

  const labelMiddle = (label?.y ?? 0) + (label?.height ?? 0) / 2;
  const cellMiddle = (cell?.y ?? 0) + (cell?.height ?? 0) / 2;

  expect(Math.abs(labelMiddle - cellMiddle)).toBeLessThan(3);
});
