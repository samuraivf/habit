import { EntryService } from '@gen/habit/v1/entry_pb';
import type { Locator, Page } from '@playwright/test';

import {
  createBoard,
  entries,
  entryEditor,
  openDay,
  recordButton,
  recordedEntries,
  saveEntry,
  startCorrection,
  uniqueName,
} from '../support/boards';
import { today } from '../support/calendar';
import { expect, test } from '../support/fixtures';
import {
  holdAndFailNextRequest,
  holdNextRequest,
  isRequestTo,
  trackInFlight,
} from '../support/network';

const savedEarlierNote = 'The earlier amount was saved. Save again to keep this one.';
const failureMessage = 'The change was not confirmed. Your draft is preserved; try again.';

type Outcome = 'succeeds' | 'fails';

type CancelledCorrection = {
  board: Locator;
  details: Locator;
  date: string;
  release: () => void;
  landed: Promise<void>;
};

async function settledAndRefreshed(page: Page, outcome: Outcome): Promise<void> {
  const updated = isRequestTo(EntryService.method.updateEntry);
  const inFlight = trackInFlight(page);

  await (outcome === 'succeeds'
    ? page.waitForEvent('requestfinished', { predicate: updated })
    : page.waitForEvent('requestfailed', { predicate: updated }));
  await page.waitForEvent('requestfinished', {
    predicate: isRequestTo(EntryService.method.listEntries),
  });
  await expect.poll(inFlight).toBe(0);
}

async function cancelCorrectionWhileSaving(
  page: Page,
  outcome: Outcome,
): Promise<CancelledCorrection> {
  const name = uniqueName('Cancelled');
  const board = await createBoard(page, name, { unit: 'hours', amount: '0.5' });
  const date = await today(page);

  await recordButton(board, '0.5 hours', name).click();
  await expect(recordedEntries(board, 1, date)).toBeVisible();

  const details = await openDay(page, board, date, date);
  const amount = await startCorrection(details);
  const hold = outcome === 'succeeds' ? holdNextRequest : holdAndFailNextRequest;
  const release = await hold(page, EntryService.method.updateEntry);
  const landed = settledAndRefreshed(page, outcome);

  await amount.fill('0.75');
  await saveEntry(details);

  await expect(
    entryEditor(details).getByRole('button', { name: 'Saving…', exact: true }),
  ).toBeVisible();
  await expect(amount).toBeEditable();

  await entryEditor(details).getByRole('button', { name: 'Cancel', exact: true }).click();

  await expect(entryEditor(details)).toHaveCount(0);

  return { board, details, date, release, landed };
}

test('a cancelled correction that fails leaves the saved amount and reopens without an error', async ({
  signedIn: page,
}) => {
  const { board, details, date, release, landed } = await cancelCorrectionWhileSaving(
    page,
    'fails',
  );

  release();
  await landed;

  await expect(details).toHaveAccessibleDescription('0.5 hours · 1 entry');
  await expect(details.getByText(savedEarlierNote, { exact: true })).toHaveCount(0);
  await expect(details.getByRole('alert')).toHaveCount(0);

  const amount = await startCorrection(details);

  await expect(amount).toHaveValue('0.5');
  await expect(details.getByRole('alert')).toHaveCount(0);
  await expect(details.getByText(savedEarlierNote, { exact: true })).toHaveCount(0);

  await entryEditor(details).getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 1, date)).toHaveAccessibleName(/ 0\.5 hours, 1 entry$/u);
});

test('a correction reopened while its cancelled save is in flight shows the saved amount once it lands', async ({
  signedIn: page,
}) => {
  const { details, release, landed } = await cancelCorrectionWhileSaving(page, 'succeeds');
  const amount = await startCorrection(details);

  release();
  await landed;

  await expect(details).toHaveAccessibleDescription('0.75 hours · 1 entry');
  await expect(amount).toHaveValue('0.75');
  await expect(details.getByText(savedEarlierNote, { exact: true })).toHaveCount(0);
  await expect(details.getByRole('alert')).toHaveCount(0);
});

test('a correction reopened and typed into while its cancelled save is in flight keeps and saves the new amount', async ({
  signedIn: page,
}) => {
  const { board, details, date, release, landed } = await cancelCorrectionWhileSaving(
    page,
    'succeeds',
  );
  const amount = await startCorrection(details);

  await amount.fill('2');

  release();
  await landed;

  await expect(details).toHaveAccessibleDescription('0.75 hours · 1 entry');
  await expect(amount).toHaveValue('2');

  await saveEntry(details);

  await expect(entryEditor(details)).toHaveCount(0);
  await expect(details).toHaveAccessibleDescription('2 hours · 1 entry');
  await expect(entries(details)).toHaveCount(1);

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 1, date)).toHaveAccessibleName(/ 2 hours, 1 entry$/u);
});

test('a correction reopened and typed into while its cancelled save fails shows the error and keeps the new amount', async ({
  signedIn: page,
}) => {
  const { board, details, date, release, landed } = await cancelCorrectionWhileSaving(
    page,
    'fails',
  );
  const amount = await startCorrection(details);

  await amount.fill('2');

  release();
  await landed;

  await expect(details.getByRole('alert')).toHaveText(failureMessage);
  await expect(amount).toHaveValue('2');
  await expect(details).toHaveAccessibleDescription('0.5 hours · 1 entry');

  await saveEntry(details);

  await expect(entryEditor(details)).toHaveCount(0);
  await expect(details).toHaveAccessibleDescription('2 hours · 1 entry');

  await page.keyboard.press('Escape');
  await page.reload();

  await expect(recordedEntries(board, 1, date)).toHaveAccessibleName(/ 2 hours, 1 entry$/u);
});
