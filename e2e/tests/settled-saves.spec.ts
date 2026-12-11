import { BoardService } from '@gen/habit/v1/board_pb';
import { EntryService } from '@gen/habit/v1/entry_pb';
import { SessionService } from '@gen/habit/v1/session_pb';
import type { Locator, Page } from '@playwright/test';

import {
  applyToCurrentPeriod,
  choosePeriod,
  createBoard,
  entries,
  entryEditor,
  fillTarget,
  openDay,
  openTargetForm,
  recordButton,
  recordedEntries,
  removeEntry,
  saveEntry,
  startCorrection,
  targetAmount,
  totals,
  uniqueName,
} from '../support/boards';
import { busyTimes, watchBusyText } from '../support/busy';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import { openSettings, weekStartOption } from '../support/identity';
import { countRequests, holdAndFailNextRequest, holdNextRequest } from '../support/network';

async function boardWithEntry(page: Page): Promise<{ board: Locator; details: Locator }> {
  const name = uniqueName('Entry');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  return { board, details: await openDay(page, board, date, date) };
}

async function boardWithTarget(page: Page): Promise<{ name: string; board: Locator }> {
  const name = uniqueName('Target');
  const board = await createBoard(page, name);
  const dialog = await openTargetForm(page, name);

  await fillTarget(dialog, { period: 'Week', amount: '4', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  return { name, board };
}

type Theme = 'System' | 'Light' | 'Dark';

function themeOption(page: Page, theme: Theme): Locator {
  return page
    .getByRole('region', { name: 'Appearance', exact: true })
    .getByRole('radiogroup', { name: 'Theme', exact: true })
    .getByRole('radio', { name: theme, exact: true });
}

async function chooseThemesAtOnce(page: Page, choices: readonly Theme[]): Promise<void> {
  const options = await Promise.all(
    choices.map(async (theme) => themeOption(page, theme).elementHandle()),
  );

  await page.evaluate((elements) => {
    for (const element of elements) {
      element?.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }),
      );
    }
  }, options);
}

async function watchThemeSwitches(page: Page): Promise<void> {
  await page.evaluate(() => {
    const root = document.documentElement;

    root.dataset.themeSwitches = '0';

    new MutationObserver(() => {
      if (root.classList.contains('theme-switching') && root.dataset.switchingSeen !== 'yes') {
        root.dataset.switchingSeen = 'yes';
        root.dataset.themeSwitches = String(Number(root.dataset.themeSwitches) + 1);
      } else if (!root.classList.contains('theme-switching')) {
        delete root.dataset.switchingSeen;
      }
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  });
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });

  return errors;
}

test('removing an entry while its correction saves still removes it when the correction fails', async ({
  signedIn: page,
}) => {
  const { board, details } = await boardWithEntry(page);
  const date = await today(page);
  const amount = await startCorrection(details);
  const release = await holdAndFailNextRequest(page, EntryService.method.updateEntry);

  await amount.fill('0.75');
  await saveEntry(details);
  await entryEditor(details).getByRole('button', { name: 'Cancel', exact: true }).click();
  await removeEntry(details);

  release();

  await expect(entries(details)).toHaveCount(0);
  await expect(details).toHaveAccessibleDescription('0 hours · no entries yet');

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 0, date)).toBeVisible();
});

test('removing a target while its change saves still removes it when the change fails', async ({
  signedIn: page,
}) => {
  const { name, board } = await boardWithTarget(page);
  const dialog = await openTargetForm(page, name);
  const release = await holdAndFailNextRequest(page, BoardService.method.setBoardTarget);

  await fillTarget(dialog, { period: 'Week', amount: '6', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();
  await dialog.getByRole('button', { name: 'Remove target', exact: true }).click();

  release();

  await expect(dialog).toHaveCount(0);
  await expect(board.getByRole('progressbar')).toHaveCount(0);

  await page.reload();

  await expect(board.getByRole('button', { name: 'Set target', exact: true })).toBeVisible();
});

test('a correction saved again behind a failed save is sent only when saved once more', async ({
  signedIn: page,
}) => {
  const { board, details } = await boardWithEntry(page);
  const date = await today(page);
  const amount = await startCorrection(details);
  const sent = countRequests(page, EntryService.method.updateEntry);
  const release = await holdAndFailNextRequest(page, EntryService.method.updateEntry);

  await amount.fill('0.75');
  await saveEntry(details);

  const saving = entryEditor(details).getByRole('button', { name: 'Saving…', exact: true });

  await expect(saving).toBeEnabled();
  await expect(amount).toBeEditable();

  await amount.fill('2');
  await saving.click();

  release();

  await expect(details.getByRole('alert')).toHaveText(
    'The change was not confirmed. Your draft is preserved; try again.',
  );
  await expect(amount).toHaveValue('2');
  await expect(details).toHaveAccessibleDescription('0.5 hours · 1 entry');
  expect(sent()).toBe(1);

  await saveEntry(details);

  await expect(entryEditor(details)).toHaveCount(0);
  await expect(details).toHaveAccessibleDescription('2 hours · 1 entry');
  expect(sent()).toBe(2);

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 1, date)).toHaveAccessibleName(/ 2 hours, 1 entry$/u);
});

test('going back to the saved week start while a change of it fails reports no failure', async ({
  signedIn: page,
}) => {
  const settings = await openSettings(page);
  const release = await holdAndFailNextRequest(page, SessionService.method.updateWorkspace);

  await weekStartOption(settings, 'Sunday').click();
  await expect(settings.getByText('Saving…', { exact: true })).toBeVisible();
  await weekStartOption(settings, 'Monday').click();

  release();

  await expect(weekStartOption(settings, 'Monday')).toBeChecked();
  await expect(settings.getByText('Saving…', { exact: true })).toHaveCount(0);
  await expect(settings.getByRole('alert')).toHaveCount(0);

  await page.reload();

  await expect(weekStartOption(settings, 'Monday')).toBeChecked();
  await expect(settings.getByRole('alert')).toHaveCount(0);
});

test('choosing the already checked theme does not switch the theme', async ({ signedIn: page }) => {
  await openSettings(page);
  await themeOption(page, 'Dark').click();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/u);
  await expect(page.locator('html')).not.toHaveClass(/theme-switching/u);

  await watchThemeSwitches(page);
  await themeOption(page, 'Dark').click();

  await expect(themeOption(page, 'Dark')).toBeChecked();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/u);
  await expect(page.locator('html')).toHaveAttribute('data-theme-switches', '0');
});

test('switching the theme twice before the first switch finishes settles on the last theme without errors', async ({
  signedIn: page,
}) => {
  const errors = collectErrors(page);

  await openSettings(page);
  await chooseThemesAtOnce(page, ['Dark', 'Light']);

  await expect(themeOption(page, 'Light')).toBeChecked();
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/u);
  await expect(page.locator('html')).not.toHaveClass(/theme-switching/u);

  await page.reload();

  await expect(themeOption(page, 'Light')).toBeChecked();
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/u);
  expect(errors).toEqual([]);
});

test('choosing the already checked target period keeps the target form as it was', async ({
  signedIn: page,
}) => {
  const { name, board } = await boardWithTarget(page);
  const dialog = await openTargetForm(page, name);
  const week = dialog
    .getByRole('radiogroup', { name: 'Target period', exact: true })
    .getByRole('radio', { name: 'Week', exact: true });

  await week.click();

  await expect(week).toBeChecked();
  await expect(targetAmount(dialog)).toHaveValue('4');
  await expect(applyToCurrentPeriod(dialog)).not.toBeChecked();
  await expect(dialog.getByRole('alert')).toHaveCount(0);

  await page.keyboard.press('Escape');

  await expect(dialog).toHaveCount(0);
  await expect(
    board.getByRole('progressbar', { name: 'Progress toward 4 sessions per week', exact: true }),
  ).toBeVisible();
});

test('the totals keep following the target period after their checked period is chosen again', async ({
  signedIn: page,
}) => {
  const { name, board } = await boardWithTarget(page);
  const region = totals(board, name);
  const period = region.getByRole('radiogroup', { name: 'Period', exact: true });

  await expect(period.getByRole('radio', { name: 'Week', exact: true })).toBeChecked();

  await choosePeriod(region, 'Week');

  const dialog = await openTargetForm(page, name);

  await fillTarget(dialog, { period: 'Month', amount: '10', applyToCurrentPeriod: true });
  await dialog.getByRole('button', { name: 'Save target', exact: true }).click();

  await expect(dialog).toHaveCount(0);
  await expect(period.getByRole('radio', { name: 'Month', exact: true })).toBeChecked();
  await expect(region.getByText(/ this month · /u)).toBeVisible();
});

test('a slow target removal keeps Removing… about 500 ms before the dialog closes', async ({
  signedIn: page,
}) => {
  const { name, board } = await boardWithTarget(page);
  const dialog = await openTargetForm(page, name);
  const release = await holdNextRequest(page, BoardService.method.setBoardTarget);

  await applyToCurrentPeriod(dialog).check();
  await watchBusyText(page, 'Removing…');
  await dialog.getByRole('button', { name: 'Remove target', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Removing…', exact: true })).toBeVisible();

  release();

  await expect(dialog).toHaveCount(0);
  await expect(board.getByRole('progressbar')).toHaveCount(0);

  const times = await busyTimes(page);

  expect((times.hidden ?? 0) - (times.shown ?? 0)).toBeGreaterThanOrEqual(450);
});

test('a slow correction keeps Saving… about 500 ms before the editor closes', async ({
  signedIn: page,
}) => {
  const { details } = await boardWithEntry(page);
  const amount = await startCorrection(details);
  const release = await holdNextRequest(page, EntryService.method.updateEntry);

  await watchBusyText(page, 'Saving…');
  await amount.fill('0.75');
  await saveEntry(details);
  await expect(
    entryEditor(details).getByRole('button', { name: 'Saving…', exact: true }),
  ).toBeVisible();

  release();

  await expect(entryEditor(details)).toHaveCount(0);
  await expect(details).toHaveAccessibleDescription('0.75 hours · 1 entry');

  const times = await busyTimes(page);

  expect((times.hidden ?? 0) - (times.shown ?? 0)).toBeGreaterThanOrEqual(450);
});
