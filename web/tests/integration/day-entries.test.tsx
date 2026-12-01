import { Code } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { createFakeBackend, today } from '../support/fake-backend';
import type { FakeBackend } from '../support/fake-backend';
import { dayDialog, openDay } from '../support/locators';
import { renderApp } from '../support/render-app';

async function openToday(prepare?: (backend: FakeBackend, boardId: string) => void) {
  const backend = createFakeBackend();
  const board = backend.addBoard();

  prepare?.(backend, board.id);

  const rendered = await renderApp(backend);

  const details = await openDay();

  return { ...rendered, board, details };
}

async function withOneHour() {
  return openToday((backend, boardId) => {
    backend.addEntry(boardId, today(), 1000n);
  });
}

function entries() {
  return dayDialog().getByRole('list', { name: 'Entries' });
}

function editor() {
  return dayDialog().getByRole('form', { name: /^Edit the entry of /u });
}

async function startCorrection(amount: string) {
  await entries()
    .getByRole('button', { name: /^Correct amount of /u })
    .click();
  await editor().getByLabelText('Amount').fill(amount);
}

describe('day entries', () => {
  it('shows an empty day and closes', async () => {
    const { details } = await openToday();

    await expect.element(details.getByText('Nothing recorded on this day yet.')).toBeVisible();
    await expect.element(details).toHaveAccessibleDescription('0 hours · no entries yet');

    await details.getByRole('button', { name: 'Close' }).click();
    await expect.element(details).not.toBeInTheDocument();
  });

  it('records from the day details', async () => {
    const { backend, board, details } = await openToday();

    await details.getByRole('button', { name: 'Add 1 hour to Study today' }).click();

    await expect.element(details).toHaveAccessibleDescription('1 hour · 1 entry');
    await expect.element(entries().getByRole('listitem')).toMatchTextContent('1 hour');
    expect(backend.entriesOf(board.id)).toHaveLength(1);
  });

  it('opens a day from the progress grid', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    backend.addEntry(board.id, today(), 1500n);
    await renderApp(backend);
    await page.getByRole('button', { name: /: 1\.5 hours, 1 entry$/u }).click();

    await expect.element(dayDialog()).toHaveAccessibleDescription('1.5 hours · 1 entry');
  });

  it('lists every entry across pages', async () => {
    await openToday((backend, boardId) => {
      for (const amount of [1000n, 2000n, 3000n]) {
        backend.addEntry(boardId, today(), amount);
      }
    });

    await expect.element(entries().getByRole('listitem').nth(2)).toBeVisible();
    await expect.element(entries().getByRole('listitem').nth(3)).not.toBeInTheDocument();
  });

  it('retries loading entries', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    backend.addEntry(board.id, today(), 1000n);
    await renderApp(backend);

    backend.fail('listEntries', Code.Unavailable);
    await openDay();

    await expect.element(dayDialog().getByText('Entries could not be loaded.')).toBeVisible();

    await dayDialog().getByRole('button', { name: 'Try again' }).click();
    await expect.element(entries().getByRole('listitem')).toBeVisible();
  });

  it('corrects an entry and updates the day total', async () => {
    const { backend, board, details } = await withOneHour();

    await startCorrection('2.5');

    await expect.element(editor().getByLabelText('Amount')).toHaveFocus();

    await editor().getByRole('button', { name: 'Save' }).click();

    await expect.element(details).toHaveAccessibleDescription('2.5 hours · 1 entry');
    await expect.element(editor()).not.toBeInTheDocument();
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([2500n]);
  });

  it('saves the amount typed and saved again while the first correction saved', async () => {
    const { backend, board, details } = await withOneHour();
    const release = backend.hold('updateEntry');

    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByLabelText('Amount').fill('3');
    await editor()
      .getByRole('button', { name: /^(Save|Saving…)$/u })
      .click();

    release();
    await expect.element(editor()).not.toBeInTheDocument();
    await expect.element(details).toHaveAccessibleDescription('3 hours · 1 entry');
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([3000n]);
  });

  it('keeps the correction open with a note when the amount changed while it saved', async () => {
    const { backend, board } = await withOneHour();
    const release = backend.hold('updateEntry');

    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByLabelText('Amount').fill('3');

    release();
    await expect
      .element(dayDialog().getByText('The earlier amount was saved. Save again to keep this one.'))
      .toBeVisible();
    await expect.element(editor().getByLabelText('Amount')).toHaveValue('3');
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([2000n]);
  });

  it('cancels a correction without saving', async () => {
    const { backend, board } = await withOneHour();

    await startCorrection('7');
    await editor().getByRole('button', { name: 'Cancel' }).click();

    await expect.element(editor()).not.toBeInTheDocument();
    await expect.element(entries().getByRole('listitem')).toMatchTextContent('1 hour');
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([1000n]);
  });

  it('shows the saved amount when a correction is cancelled while it saves', async () => {
    const { backend, board, details } = await withOneHour();
    const release = backend.hold('updateEntry');

    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByRole('button', { name: 'Cancel' }).click();

    release();

    await expect.element(details).toHaveAccessibleDescription('2 hours · 1 entry');
    await expect
      .element(dayDialog().getByText('The earlier amount was saved. Save again to keep this one.'))
      .not.toBeInTheDocument();
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([2000n]);

    await entries()
      .getByRole('button', { name: /^Correct amount of /u })
      .click();

    await expect.element(editor().getByLabelText('Amount')).toHaveValue('2');
  });

  it('shows the saved amount in a correction reopened while the cancelled one saves', async () => {
    const { backend, details } = await withOneHour();
    const release = backend.hold('updateEntry');

    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByRole('button', { name: 'Cancel' }).click();
    await entries()
      .getByRole('button', { name: /^Correct amount of /u })
      .click();

    release();

    await expect.element(details).toHaveAccessibleDescription('2 hours · 1 entry');
    await expect.element(editor().getByLabelText('Amount')).toHaveValue('2');
    await expect
      .element(dayDialog().getByText('The earlier amount was saved. Save again to keep this one.'))
      .not.toBeInTheDocument();
  });

  it('keeps the amount typed in a reopened correction when the cancelled one saves', async () => {
    const { backend, board, details } = await withOneHour();
    const release = backend.hold('updateEntry');

    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByRole('button', { name: 'Cancel' }).click();
    await startCorrection('3');

    release();

    await expect.element(details).toHaveAccessibleDescription('2 hours · 1 entry');
    await expect.element(editor().getByLabelText('Amount')).toHaveValue('3');
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([2000n]);
  });

  it('saves and closes a reopened correction when the cancelled one saves first', async () => {
    const { backend, board, details } = await withOneHour();
    const release = backend.hold('updateEntry');

    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByRole('button', { name: 'Cancel' }).click();
    await startCorrection('3');
    await editor().getByRole('button', { name: 'Save' }).click();

    release();

    await expect.element(details).toHaveAccessibleDescription('3 hours · 1 entry');
    await expect.element(editor()).not.toBeInTheDocument();
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([3000n]);
  });

  it('keeps a reopened correction and shows the failure when the cancelled one fails', async () => {
    const { backend, board } = await withOneHour();
    const release = backend.hold('updateEntry');

    backend.fail('updateEntry', Code.Unavailable);
    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByRole('button', { name: 'Cancel' }).click();
    await startCorrection('3');
    await editor().getByRole('button', { name: 'Save' }).click();

    release();

    await expect.element(editor().getByRole('alert')).toBeVisible();
    await expect.element(editor().getByLabelText('Amount')).toHaveValue('3');
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([1000n]);
  });

  it('removes the entry when Remove is clicked after a cancelled correction that fails', async () => {
    const { backend, board, details } = await withOneHour();
    const release = backend.hold('updateEntry');

    backend.fail('updateEntry', Code.Unavailable);
    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByRole('button', { name: 'Cancel' }).click();
    await entries()
      .getByRole('button', { name: /^Remove entry of /u })
      .click();

    release();

    await expect.element(details).toHaveAccessibleDescription('0 hours · no entries yet');
    expect(backend.entriesOf(board.id)).toStrictEqual([]);
  });

  it('opens a correction without an error when a cancelled correction failed', async () => {
    const { backend, board } = await withOneHour();
    const release = backend.hold('updateEntry');

    backend.fail('updateEntry', Code.Unavailable);
    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();
    await editor().getByRole('button', { name: 'Cancel' }).click();

    release();

    await expect.poll(() => backend.faultPending('updateEntry')).toBe(false);

    await entries()
      .getByRole('button', { name: /^Correct amount of /u })
      .click();

    await expect.element(editor().getByLabelText('Amount')).toHaveValue('1');
    await expect.element(editor().getByRole('alert')).not.toBeInTheDocument();
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([1000n]);
  });

  it('rejects an invalid correction next to the field', async () => {
    const { backend, board } = await withOneHour();

    await startCorrection('0');
    await editor().getByRole('button', { name: 'Save' }).click();

    await expect
      .element(editor().getByLabelText('Amount'))
      .toHaveAccessibleErrorMessage('Use an amount above 0.');
    await expect.element(editor().getByLabelText('Amount')).toBeInvalid();
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([1000n]);
  });

  it('keeps a corrected day within the day maximum', async () => {
    const { backend, board } = await openToday((fake, boardId) => {
      fake.addEntry(boardId, today(), 20_000n);
      fake.addEntry(boardId, today(), 1000n);
    });

    await entries()
      .getByRole('button', { name: /^Correct amount of 1 hour/u })
      .click();

    await expect
      .element(editor().getByText('Up to 4 hours for this day, 2 decimals'))
      .toBeVisible();

    await editor().getByLabelText('Amount').fill('5');
    await editor().getByRole('button', { name: 'Save' }).click();

    await expect
      .element(editor().getByLabelText('Amount'))
      .toHaveAccessibleErrorMessage('Use at most 4 hours for this day.');
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toContain(1000n);
  });

  it('drops characters an amount cannot hold as they are typed', async () => {
    await withOneHour();
    await startCorrection('2h.5x');

    await expect.element(editor().getByLabelText('Amount')).toHaveValue('2.5');
  });

  it('keeps the correction draft when the board was archived elsewhere', async () => {
    const { backend, board } = await withOneHour();

    await startCorrection('2.5');
    backend.archiveElsewhere(board.id);
    await editor().getByRole('button', { name: 'Save' }).click();

    await expect
      .element(editor().getByRole('alert'))
      .toMatchTextContent('This board was archived on another device.');
    await expect.element(editor().getByLabelText('Amount')).toHaveValue('2.5');
    expect(backend.entriesOf(board.id).map((entry) => entry.amount)).toStrictEqual([1000n]);
  });

  it('keeps the draft when the entry changed elsewhere until the latest values are loaded', async () => {
    const { backend, board } = await withOneHour();

    backend.changeEntry(backend.onlyEntryOf(board.id).id, { amount: 4000n });
    await startCorrection('2');
    await editor().getByRole('button', { name: 'Save' }).click();

    await expect.element(editor().getByText('This entry changed on another device.')).toBeVisible();
    await expect.element(editor().getByLabelText('Amount')).toHaveValue('2');
    await expect.element(editor().getByRole('button', { name: 'Save' })).toBeDisabled();
    await expect.element(editor().getByRole('button', { name: 'Cancel' })).toBeEnabled();

    await editor().getByRole('button', { name: 'Load latest' }).click();

    await expect.element(editor().getByLabelText('Amount')).toHaveValue('4');
    await expect.element(editor().getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('keeps a draft whose entry was removed elsewhere until it is discarded', async () => {
    const { backend, board, details } = await withOneHour();

    await startCorrection('2');
    backend.removeEntry(backend.onlyEntryOf(board.id).id);
    await editor().getByRole('button', { name: 'Save' }).click();

    await expect.element(editor().getByLabelText('Amount')).toHaveValue('2');
    await expect.element(editor().getByRole('button', { name: 'Save' })).toBeDisabled();

    await editor().getByRole('button', { name: 'Discard' }).click();

    await expect.element(details.getByText('Nothing recorded on this day yet.')).toBeVisible();
  });

  it('keeps a correction draft when its entry is removed elsewhere and the day refreshes', async () => {
    const { backend, board } = await withOneHour();

    await startCorrection('2.5');
    backend.removeEntry(backend.onlyEntryOf(board.id).id);
    await dayDialog().getByRole('button', { name: /^Add /u }).click();

    await expect.element(editor().getByLabelText('Amount')).toHaveValue('2.5');
    await expect
      .element(editor().getByText('This entry was removed on another device.'))
      .toBeVisible();
  });

  it('forgets a cancelled correction when its entry is removed elsewhere', async () => {
    const { backend, board } = await withOneHour();

    await startCorrection('2.5');
    await editor().getByRole('button', { name: 'Cancel' }).click();
    backend.removeEntry(backend.onlyEntryOf(board.id).id);
    await dayDialog().getByRole('button', { name: /^Add /u }).click();

    await expect.element(entries().getByRole('listitem')).toMatchTextContent('1 hour');
    await expect.element(entries().getByRole('listitem')).not.toMatchTextContent(/removed/u);
  });

  it('removes an entry', async () => {
    const { backend, board, details } = await withOneHour();

    await entries()
      .getByRole('button', { name: /^Remove entry of 1 hour/u })
      .click();

    await expect.element(details).toHaveAccessibleDescription('0 hours · no entries yet');
    await expect.element(entries()).not.toBeInTheDocument();
    expect(backend.entriesOf(board.id)).toHaveLength(0);
  });

  it('removes an entry that was already removed elsewhere without an error', async () => {
    const { backend, board, details } = await withOneHour();

    backend.removeEntry(backend.onlyEntryOf(board.id).id);
    await entries()
      .getByRole('button', { name: /^Remove entry of 1 hour/u })
      .click();

    await expect.element(details).toHaveAccessibleDescription('0 hours · no entries yet');
    await expect.element(entries()).not.toBeInTheDocument();
    await expect.element(details.getByRole('alert')).not.toBeInTheDocument();
  });

  it('reports a failed removal and keeps the entry', async () => {
    const { backend, board } = await withOneHour();

    backend.fail('deleteEntry', Code.Unavailable);
    await entries()
      .getByRole('button', { name: /^Remove entry of 1 hour/u })
      .click();

    await expect
      .element(entries().getByRole('alert'))
      .toMatchTextContent('The removal was not confirmed. Check the day or try again.');
    expect(backend.entriesOf(board.id)).toHaveLength(1);
  });
});

describe('day entries after the session expires', () => {
  it('hides the open day and keeps the correction draft until the user signs in again', async () => {
    const { backend, board } = await withOneHour();

    await startCorrection('3');
    backend.signOut();
    await editor().getByRole('button', { name: 'Save' }).click();

    await expect.element(page.getByText(/^Session expired\./u)).toBeVisible();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();

    backend.signIn();
    await page.getByRole('button', { name: 'Check session' }).click();

    await expect.element(editor().getByLabelText('Amount')).toHaveValue('3');
    await editor().getByRole('button', { name: 'Save' }).click();

    await expect
      .poll(() => backend.entriesOf(board.id).map((entry) => entry.amount))
      .toStrictEqual([3000n]);
  });
});
