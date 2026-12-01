import { boardCard, createBoard, fillTarget, openTargetForm, uniqueName } from '../support/boards';
import { expect, test } from '../support/fixtures';
import { newAccount, openSettings, signIn } from '../support/identity';

test('the first sign-in stores an old browser timezone name under its current name', async ({
  browser,
}) => {
  const context = await browser.newContext({ timezoneId: 'Europe/Kiev' });
  const page = await context.newPage();

  await signIn(page, newAccount('Kiev'));

  const settings = await openSettings(page);

  await expect(settings.getByRole('combobox', { name: /^Timezone /u })).toHaveAccessibleName(
    /^Timezone Europe\/Kyiv \(UTC\+\d\)$/u,
  );

  await context.close();
});

test('the first sign-in falls back to UTC for a timezone the server does not know', async ({
  page,
}) => {
  await page.addInitScript({
    content: `
      const original = Intl.DateTimeFormat.prototype.resolvedOptions;

      Intl.DateTimeFormat.prototype.resolvedOptions = function resolvedOptions() {
        return { ...original.call(this), timeZone: 'Mars/Olympus_Mons' };
      };
    `,
  });

  await signIn(page, newAccount('Mars'));

  const settings = await openSettings(page);

  await expect(settings.getByRole('combobox', { name: /^Timezone /u })).toHaveAccessibleName(
    'Timezone UTC (UTC)',
  );
});

test('the theme applies at once, survives a reload and stays on its device', async ({
  signedIn: page,
  openDevice,
  alice,
}) => {
  await openSettings(page);

  const theme = page.getByRole('radiogroup', { name: 'Theme', exact: true });

  await expect(theme.getByRole('radio', { name: 'System', exact: true })).toBeChecked();

  await theme.getByRole('radio', { name: 'Dark', exact: true }).click();

  await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/u);

  await page.reload();

  await expect(theme.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
  await expect(page.locator('html')).toHaveClass(/(^|\s)dark(\s|$)/u);

  const other = await openDevice(alice);

  await openSettings(other);

  await expect(
    other
      .getByRole('radiogroup', { name: 'Theme', exact: true })
      .getByRole('radio', { name: 'System', exact: true }),
  ).toBeChecked();
});

test('amounts accept a comma as a decimal mark or a thousands separator', async ({
  signedIn: page,
}) => {
  const hours = uniqueName('Hours');

  await createBoard(page, hours, { unit: 'hours', amount: '1,5' });

  await expect(
    boardCard(page, hours).getByText('1.5 hours per tap', { exact: true }),
  ).toBeVisible();

  const pages = uniqueName('Pages');
  const board = await createBoard(page, pages, { unit: 'pages' });
  const dialog = await openTargetForm(page, pages);

  await fillTarget(dialog, { period: 'Year', amount: '1,500', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(
    board.getByRole('progressbar', { name: /^Progress toward 1,?500 pages per year$/u }),
  ).toBeVisible();
});

test('a board name loses its extra spaces when it is saved', async ({ signedIn: page }) => {
  const name = uniqueName('Morning run');

  await createBoard(page, `  ${name.replace(' ', '   ')} `);

  await expect(boardCard(page, name)).toBeVisible();

  await page.reload();

  await expect(boardCard(page, name)).toBeVisible();
});
