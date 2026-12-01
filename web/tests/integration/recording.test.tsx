import { Code } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { addDays, shortDate } from '@/utils/calendar';

import { createFakeBackend, today } from '../support/fake-backend';
import { distinctStates, fastSaveMs, framesAround } from '../support/frames';
import { boardCard, dayCell, dayName, openDay, recordButton, yesterday } from '../support/locators';
import { renderApp } from '../support/render-app';

async function renderBoard() {
  const backend = createFakeBackend();
  const board = backend.addBoard();
  const rendered = await renderApp(backend);

  return { ...rendered, board, card: boardCard() };
}

describe('recording', () => {
  it('records one entry per click and updates the board', async () => {
    const { backend, board, card } = await renderBoard();

    await recordButton(card).click();

    await expect.element(page.getByText('Recorded +1 hour on Study.')).toBeVisible();
    await expect.element(dayCell(card)).toHaveAccessibleName(/: 1 hour, 1 entry$/u);

    await recordButton(card).click();

    await expect.element(dayCell(card)).toHaveAccessibleName(/: 2 hours, 2 entries$/u);
    expect(backend.entriesOf(board.id)).toHaveLength(2);
  });

  it('hides the recorded confirmation after a few seconds', async () => {
    const { card } = await renderBoard();

    await recordButton(card).click();

    const notice = page.getByText('Recorded +1 hour on Study.');

    await expect.element(notice).toBeVisible();
    await expect.element(notice, { timeout: 6000 }).not.toBeInTheDocument();
  });

  it('records on an earlier day from its day details', async () => {
    const { backend, board, card } = await renderBoard();
    const day = yesterday();
    const details = await openDay(card, day);

    await details.getByRole('button', { name: `Add 1 hour to Study on ${dayName(day)}` }).click();

    await expect
      .element(page.getByText(`Recorded +1 hour on Study for ${shortDate(day, today())}.`))
      .toBeVisible();
    await expect.element(details).toHaveAccessibleDescription('1 hour · 1 entry');
    expect(backend.entriesOf(board.id).map((entry) => entry.date?.day)).toStrictEqual([
      Number(day.slice(8)),
    ]);
  });

  it('does not open future days', async () => {
    const { card } = await renderBoard();

    await expect.element(dayCell(card)).toBeEnabled();
    await expect.element(dayCell(card, addDays(today(), -300))).toBeEnabled();

    const future = card.getByRole('button', { name: /, future$/u }).elements();

    expect(future.every((cell) => cell.hasAttribute('disabled'))).toBe(true);
  });

  it('records without a busy frame when the save is fast', async () => {
    const { backend, card } = await renderBoard();

    backend.delay('createEntry', fastSaveMs);

    const frames = await framesAround(async () => {
      await recordButton(card).click();
      await expect.element(dayCell(card)).toHaveAccessibleName(/: 1 hour, 1 entry$/u);
    });

    expect(
      distinctStates(frames.map((frame) => frame.split('; ').slice(1).join('; '))),
    ).toHaveLength(1);
  });

  it('records every click while an earlier one is still saving', async () => {
    const { backend, board, card } = await renderBoard();
    const release = backend.hold('createEntry');

    await recordButton(card).click();
    await expect.element(recordButton(card)).toHaveAttribute('aria-busy', 'true');
    await expect.element(recordButton(card)).toBeEnabled();
    await recordButton(card).click();

    release();
    await expect.element(dayCell(card)).toHaveAccessibleName(/: 2 hours, 2 entries$/u);
    await expect.element(recordButton(card)).toHaveAttribute('aria-busy', 'false');
    expect(backend.entriesOf(board.id)).toHaveLength(2);
  });

  it('stops at the daily maximum while earlier clicks are still saving', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    backend.addEntry(board.id, today(), 23_000n);
    await renderApp(backend);

    const card = boardCard();
    const release = backend.hold('createEntry');

    await recordButton(card).click();

    await expect.element(recordButton(card)).toBeDisabled();

    release();
    await expect.element(dayCell(card)).toHaveAccessibleName(/: 24 hours, 2 entries$/u);
    expect(backend.entriesOf(board.id)).toHaveLength(2);
  });

  it('shows no earlier confirmation after a failure is dismissed', async () => {
    const { backend, card } = await renderBoard();

    await recordButton(card).click();
    await expect.element(page.getByText(/^Recorded/u)).toBeVisible();

    backend.fail('createEntry', Code.Unavailable);
    await recordButton(card).click();
    await page.getByRole('alert').getByRole('button', { name: 'Dismiss' }).click();

    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
    expect(page.getByText(/^Recorded/u).elements()).toHaveLength(0);
  });

  it('keeps the confirmation in place while the next click saves', async () => {
    const { backend, card } = await renderBoard();

    await recordButton(card).click();
    await expect.element(page.getByText(/^Recorded/u)).toBeVisible();

    const release = backend.hold('createEntry');

    await recordButton(card).click();

    await expect.element(page.getByText(/^Recorded/u)).toBeVisible();

    release();
    await expect.element(dayCell(card)).toHaveAccessibleName(/: 2 hours, 2 entries$/u);
  });

  it('retries a lost response without recording twice', async () => {
    const { backend, board, card } = await renderBoard();

    backend.fail('createEntry', Code.Unavailable, true);
    await recordButton(card).click();

    await expect
      .element(page.getByRole('alert'))
      .toMatchTextContent("isn't confirmed yet. Try again: it won't be counted twice.");
    await expect.element(recordButton(card)).toBeEnabled();

    await page.getByRole('alert').getByRole('button', { name: 'Try again' }).click();

    await expect.element(dayCell(card)).toHaveAccessibleName(/: 1 hour, 1 entry$/u);
    expect(backend.entriesOf(board.id)).toHaveLength(1);
  });

  it('dismisses an unconfirmed click and shows what the server stored', async () => {
    const { backend, board, card } = await renderBoard();

    backend.fail('createEntry', Code.Unavailable, true);
    await recordButton(card).click();
    await page.getByRole('alert').getByRole('button', { name: 'Dismiss' }).click();

    await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
    await expect.element(dayCell(card)).toHaveAccessibleName(/: 1 hour, 1 entry$/u);
    await expect.element(recordButton(card)).toBeEnabled();
    expect(backend.entriesOf(board.id)).toHaveLength(1);
  });

  it('asks for a refresh when the board was archived elsewhere', async () => {
    const { backend, board, card } = await renderBoard();

    backend.archiveElsewhere(board.id);
    await recordButton(card).click();

    await expect
      .element(page.getByRole('alert'))
      .toMatchTextContent('Study was archived or removed on another device.');

    await page.getByRole('alert').getByRole('button', { name: 'Refresh' }).click();

    await expect.element(card).not.toBeInTheDocument();
    expect(backend.entriesOf(board.id)).toHaveLength(0);
  });
});
