import { Code } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { createFakeBackend, today } from '../support/fake-backend';
import { distinctStates, fastSaveMs, framesAround } from '../support/frames';
import { boardCard, recordButton } from '../support/locators';
import { renderApp } from '../support/render-app';

async function openClickAmount() {
  await boardCard().getByRole('button', { name: 'Board actions for Study' }).click();
  await page.getByRole('menuitem', { name: 'Change amount per tap' }).click();
}

function clickAmountDialog() {
  return page.getByRole('dialog', { name: 'Amount per tap for Study' });
}

function amount() {
  return clickAmountDialog().getByRole('textbox', { name: 'Amount per tap' });
}

function save() {
  return clickAmountDialog().getByRole('button', { name: /^(Save amount|Saving…)$/u });
}

describe('changing the amount per tap', () => {
  it('records new taps with the new amount and keeps recorded entries', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    backend.addEntry(board.id, today(), 1000n);
    await renderApp(backend);
    await openClickAmount();

    await expect.element(amount()).toHaveValue('1');

    await amount().fill('0.5');
    await save().click();

    await expect.element(clickAmountDialog()).not.toBeInTheDocument();
    await recordButton(boardCard(), 'Study', '0.5 hours').click();

    await expect
      .poll(() => backend.entriesOf(board.id).map((entry) => entry.amount))
      .toEqual([1000n, 500n]);
    expect(backend.boardOf(board.id)?.clickAmount).toBe(500n);
  });

  it('saves an amount typed with a trailing decimal point', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await openClickAmount();
    await amount().fill('2.');
    await save().click();

    await expect.element(clickAmountDialog()).not.toBeInTheDocument();
    expect(backend.boardOf(board.id)?.clickAmount).toBe(2000n);
  });

  it('closes a fast save without showing saving', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    backend.delay('updateBoard', fastSaveMs);
    await renderApp(backend);
    await openClickAmount();
    await amount().fill('2');

    const frames = await framesAround(async () => {
      await save().click();
      await expect.element(clickAmountDialog()).not.toBeInTheDocument();
    });

    expect(distinctStates(frames).filter((frame) => frame.endsWith('; busy text'))).toStrictEqual(
      [],
    );
    expect(backend.boardOf(board.id)?.clickAmount).toBe(2000n);
  });

  it('saves the amount typed and submitted again while the first amount saved', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await openClickAmount();

    const release = backend.hold('updateBoard');

    await amount().fill('2');
    await save().click();
    await amount().fill('3');
    await save().click();

    release();
    await expect.element(clickAmountDialog()).not.toBeInTheDocument();
    await expect.element(recordButton(boardCard(), 'Study', '3 hours')).toBeVisible();
    expect(backend.boardOf(board.id)?.clickAmount).toBe(3000n);
  });

  it('states that a whole-number unit takes whole numbers and reports a fraction', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ unit: 'minutes', unitSingular: 'minute', clickAmount: 15_000n });
    await renderApp(backend);
    await openClickAmount();

    await expect
      .element(clickAmountDialog().getByText('Whole numbers up to 1,440 minutes'))
      .toBeVisible();

    await amount().fill('1.5');
    await userEvent.tab();

    await expect.element(amount()).toHaveAttribute('aria-invalid', 'true');
    await expect.element(clickAmountDialog().getByText('Use a whole number.')).toBeVisible();
  });

  it('states the unit limit and reports an amount above it under the field', async () => {
    const backend = createFakeBackend();

    backend.addBoard();
    await renderApp(backend);
    await openClickAmount();

    await expect.element(clickAmountDialog().getByText('Up to 24 hours, 2 decimals')).toBeVisible();

    await amount().fill('25');
    await userEvent.tab();

    await expect.element(amount()).toHaveAttribute('aria-invalid', 'true');
    await expect.element(clickAmountDialog().getByText('Use at most 24 hours.')).toBeVisible();
  });

  it('keeps the typed amount and offers another save when the save fails', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    backend.fail('updateBoard', Code.Unavailable);
    await renderApp(backend);
    await openClickAmount();
    await amount().fill('2');
    await save().click();

    await expect
      .element(clickAmountDialog().getByRole('alert'))
      .toHaveTextContent('The new amount per tap was not confirmed. Try again.');
    await expect.element(amount()).toHaveValue('2');

    await save().click();

    await expect.element(clickAmountDialog()).not.toBeInTheDocument();
    expect(backend.boardOf(board.id)?.clickAmount).toBe(2000n);
  });

  it('keeps the dialog open with a note when the amount changed while it saved', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await openClickAmount();

    const release = backend.hold('updateBoard');

    await amount().fill('2');
    await save().click();
    await amount().fill('3');

    release();
    await expect
      .element(clickAmountDialog().getByRole('status'))
      .toHaveTextContent('The earlier amount was saved. Save again to keep this one.');
    await expect.element(amount()).toHaveValue('3');
    expect(backend.boardOf(board.id)?.clickAmount).toBe(2000n);
  });
});
