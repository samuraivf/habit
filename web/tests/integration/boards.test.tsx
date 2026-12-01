import { Code } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { BoardColor } from '@/gen/habit/v1/board_pb';

import { createFakeBackend } from '../support/fake-backend';
import { boardCard, chooseUnit, recordButton } from '../support/locators';
import { renderApp } from '../support/render-app';

function boardForm() {
  return page.getByRole('form', { name: 'Create an activity board' });
}

async function fillBoard(name: string, unit: string, clickAmount: string) {
  await page.getByRole('button', { name: 'New activity board' }).click();
  await boardForm().getByLabelText('Name').fill(name);
  await chooseUnit(boardForm(), unit);
  await boardForm().getByLabelText('Amount per tap').fill(clickAmount);
}

async function openColorDialog() {
  await page.getByRole('button', { name: 'Board actions for Study' }).click();
  await page.getByRole('menuitem', { name: 'Change color' }).click();
}

function colorDialog() {
  return page.getByRole('dialog', { name: 'Color for Study' });
}

describe('boards', () => {
  it('lists every board across pages', async () => {
    const backend = createFakeBackend();

    for (const name of ['Study', 'Read', 'Run']) {
      backend.addBoard({ name });
    }

    await renderApp(backend);

    await Promise.all(
      ['Study', 'Read', 'Run'].map(async (name) => expect.element(boardCard(name)).toBeVisible()),
    );
  });

  it('shows the loading state and a retry when the boards cannot be loaded', async () => {
    const backend = createFakeBackend();
    const release = backend.hold('listBoards');

    backend.addBoard();
    backend.fail('listBoards', Code.Unavailable);
    await renderApp(backend);

    await expect.element(page.getByLabelText('Loading your boards')).toBeInTheDocument();

    release();
    await expect.element(page.getByText('Your boards could not be loaded.')).toBeVisible();

    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.element(boardCard()).toBeVisible();
  });

  it('offers the first board from the empty state', async () => {
    await renderApp();

    await expect
      .element(page.getByRole('heading', { name: 'No activity boards yet' }))
      .toBeVisible();

    await page.getByRole('button', { name: 'New activity board' }).click();
    await expect.element(boardForm().getByLabelText('Name')).toHaveFocus();
  });

  it('creates a board with the chosen unit, amount and color', async () => {
    const { backend } = await renderApp();

    await fillBoard('Read', 'pages', '12');

    await expect
      .element(boardForm().getByRole('combobox', { name: 'Unit' }))
      .toHaveTextContent('pages');
    await expect.element(boardForm().getByText('Whole numbers up to 5,000 pages')).toBeVisible();

    await boardForm().getByRole('radio', { name: 'Rose' }).click();
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    const board = boardCard('Read');

    await expect.element(board).toBeVisible();
    await expect.element(board).toHaveAttribute('data-board-color', 'rose');
    await expect.element(recordButton(board, 'Read', '12 pages')).toBeVisible();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(backend.boardCount()).toBe(1);
  });

  it('reads a typed comma as a thousands separator', async () => {
    await renderApp();
    await fillBoard('Walk', 'steps', '');
    await boardForm().getByLabelText('Amount per tap').click();
    await userEvent.keyboard('10,000');
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect.element(recordButton(boardCard('Walk'), 'Walk', '10,000 steps')).toBeVisible();
  });

  it('creates a board with a custom unit of letters only', async () => {
    const { backend } = await renderApp();

    await fillBoard('Climb', 'flights 2!', '3');

    await expect
      .element(boardForm().getByRole('combobox', { name: 'Unit' }))
      .toHaveTextContent('flights');

    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect.element(recordButton(boardCard('Climb'), 'Climb', '3 flights')).toBeVisible();
    expect(backend.boardCount()).toBe(1);
  });

  it('keeps Create board disabled until the required fields have values', async () => {
    await renderApp();
    await page.getByRole('button', { name: 'New activity board' }).click();

    const create = boardForm().getByRole('button', { name: 'Create board' });

    await expect.element(create).toBeDisabled();
    await boardForm().getByLabelText('Name').fill('Read');
    await expect.element(create).toBeDisabled();
    await chooseUnit(boardForm(), 'pages');
    await expect.element(create).toBeEnabled();
    await boardForm().getByLabelText('Amount per tap').fill('');
    await expect.element(create).toBeDisabled();
  });

  it('checks the unit when the user leaves it', async () => {
    await renderApp();
    await page.getByRole('button', { name: 'New activity board' }).click();
    await boardForm().getByLabelText('Name').fill('Read');

    const unit = boardForm().getByRole('combobox', { name: 'Unit' });

    await unit.click();
    await userEvent.keyboard('{Escape}');
    await userEvent.tab();

    await expect.element(unit).toHaveAccessibleErrorMessage('Choose a unit.');
  });

  it('maps a typed singular to the listed unit', async () => {
    await renderApp();
    await page.getByRole('button', { name: 'New activity board' }).click();
    await boardForm().getByRole('combobox', { name: 'Unit' }).click();
    await page.getByRole('combobox', { name: 'Search units or type your own' }).fill('hour');

    await expect.element(page.getByRole('option', { name: /^Use /u })).not.toBeInTheDocument();

    await userEvent.keyboard('{Enter}');

    await expect
      .element(boardForm().getByRole('combobox', { name: 'Unit' }))
      .toHaveTextContent('hours');
  });

  it('suggests the least used color for a new board', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ color: BoardColor.TEAL });
    await renderApp(backend);
    await page.getByRole('button', { name: 'New activity board' }).click();

    await expect.element(boardForm().getByRole('radio', { name: 'Blue' })).toBeChecked();
  });

  it('counts the name length as it nears the limit', async () => {
    await renderApp();
    await page.getByRole('button', { name: 'New activity board' }).click();
    await boardForm().getByLabelText('Name').fill('a'.repeat(50));

    await expect.element(boardForm().getByText('50 of 60 characters')).toBeVisible();
  });

  it('explains invalid input next to each field and creates nothing', async () => {
    const { backend } = await renderApp();

    await fillBoard('Study <3', 'hours', '0');
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect
      .element(boardForm().getByLabelText('Name'))
      .toHaveAccessibleErrorMessage("Use letters, numbers, spaces and - ' & . , ( ) +");
    await expect
      .element(boardForm().getByLabelText('Amount per tap'))
      .toHaveAccessibleErrorMessage('Use an amount above 0.');
    await expect.element(boardForm().getByLabelText('Name')).toHaveFocus();
    expect(backend.boardCount()).toBe(0);
  });

  it('creates one board when a lost response is retried', async () => {
    const { backend } = await renderApp();

    backend.fail('createBoard', Code.Unavailable, true);
    await fillBoard('Read', 'pages', '10');
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect
      .element(boardForm().getByRole('alert'))
      .toHaveTextContent(
        'The board was not confirmed. Submit again to retry; it will not be created twice.',
      );

    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect.element(boardCard('Read')).toBeVisible();
    expect(backend.boardCount()).toBe(1);
  });

  it('creates a second board when the input changes after a failure', async () => {
    const { backend } = await renderApp();

    backend.fail('createBoard', Code.Unavailable, true);
    await fillBoard('Read', 'pages', '10');
    await boardForm().getByRole('button', { name: 'Create board' }).click();
    await expect.element(boardForm().getByRole('alert')).toBeVisible();

    await boardForm().getByLabelText('Name').fill('Write');
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect.element(boardCard('Write')).toBeVisible();
    await expect.element(boardCard('Read')).toBeVisible();
    expect(backend.boardCount()).toBe(2);
  });

  it('changes the board color', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ color: BoardColor.TEAL });

    await renderApp(backend);
    await openColorDialog();

    await expect.element(colorDialog().getByRole('radio', { name: 'Teal' })).toBeChecked();

    const release = backend.hold('updateBoard');

    await colorDialog().getByRole('radio', { name: 'Violet' }).click();
    await expect.element(colorDialog().getByText('Saving color…')).toBeVisible();

    release();
    await expect.element(boardCard()).toHaveAttribute('data-board-color', 'violet');
    await expect.element(colorDialog()).not.toBeInTheDocument();
    expect(backend.boardOf(board.id)?.color).toBe(BoardColor.VIOLET);
  });

  it('shows each color pick at once and saves the last one picked during a save', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ color: BoardColor.TEAL });

    await renderApp(backend);
    await openColorDialog();

    const release = backend.hold('updateBoard');

    await colorDialog().getByRole('radio', { name: 'Violet' }).click();

    await expect.element(colorDialog().getByRole('radio', { name: 'Violet' })).toBeChecked();
    await expect.element(colorDialog().getByRole('radio', { name: 'Rose' })).toBeEnabled();

    await colorDialog().getByRole('radio', { name: 'Rose' }).click();
    await expect.element(colorDialog().getByRole('radio', { name: 'Rose' })).toBeChecked();

    release();
    await expect.element(colorDialog()).not.toBeInTheDocument();
    await expect.element(boardCard()).toHaveAttribute('data-board-color', 'rose');
    expect(backend.boardOf(board.id)?.color).toBe(BoardColor.ROSE);
    expect(backend.calls.filter((method) => method === 'updateBoard')).toHaveLength(2);
  });

  it('saves a color picked while the boards reload after the previous pick', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ color: BoardColor.TEAL });

    await renderApp(backend);
    await openColorDialog();

    const releaseList = backend.hold('listBoards');

    await colorDialog().getByRole('radio', { name: 'Violet' }).click();
    await expect.poll(() => backend.boardOf(board.id)?.color).toBe(BoardColor.VIOLET);

    await colorDialog().getByRole('radio', { name: 'Rose' }).click();
    releaseList();

    await expect.element(colorDialog()).not.toBeInTheDocument();
    await expect.element(boardCard()).toHaveAttribute('data-board-color', 'rose');
    expect(backend.boardOf(board.id)?.color).toBe(BoardColor.ROSE);
  });

  it('keeps the form open with a note when it was edited while the board was created', async () => {
    const backend = createFakeBackend();
    const release = backend.hold('createBoard');

    await renderApp(backend);
    await fillBoard('Write', 'pages', '1');
    await boardForm().getByRole('button', { name: 'Create board' }).click();
    await boardForm().getByLabelText('Name').fill('Writing');

    release();
    await expect
      .element(boardForm().getByRole('status'))
      .toHaveTextContent('“Write” was created. Create board again to also add this one.');
    await expect.element(boardForm().getByLabelText('Name')).toHaveValue('Writing');
    expect(backend.boardCount()).toBe(1);
  });

  it('asks before creating a second board when the edited form is submitted while the first saves', async () => {
    const backend = createFakeBackend();
    const release = backend.hold('createBoard');

    await renderApp(backend);
    await fillBoard('Write', 'pages', '1');
    await boardForm().getByRole('button', { name: 'Create board' }).click();
    await boardForm().getByLabelText('Name').fill('Writing');
    await boardForm()
      .getByRole('button', { name: /^(Create board|Creating…)$/u })
      .click();

    release();
    await expect
      .element(boardForm().getByRole('status'))
      .toHaveTextContent('“Write” was created. Create board again to also add this one.');
    expect(backend.boardCount()).toBe(1);
  });

  it('keeps the new board form usable while it saves', async () => {
    const backend = createFakeBackend();
    const release = backend.hold('createBoard');

    await renderApp(backend);
    await fillBoard('Write', 'pages', '1');
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect.element(boardForm().getByLabelText('Name')).toBeEnabled();
    await expect.element(boardForm().getByRole('combobox', { name: 'Unit' })).toBeEnabled();
    await expect.element(boardForm().getByRole('button', { name: 'Cancel' })).toBeEnabled();

    await boardForm()
      .getByRole('button', { name: /^(Create board|Creating…)$/u })
      .click();

    release();
    await expect.element(boardCard('Write')).toBeVisible();
    expect(backend.boardCount()).toBe(1);
  });

  it('reports an unconfirmed color change', async () => {
    const backend = createFakeBackend();

    backend.addBoard();
    backend.fail('updateBoard', Code.Unavailable);
    await renderApp(backend);
    await openColorDialog();
    await colorDialog().getByRole('radio', { name: 'Violet' }).click();

    await expect
      .element(colorDialog().getByRole('alert'))
      .toHaveTextContent(
        'The color change was not confirmed. Check the selected color or try again.',
      );

    await colorDialog().getByRole('button', { name: 'Close' }).click();
    await expect.element(boardCard()).toHaveAttribute('data-board-color', 'teal');
  });

  it('explains a color change on a board archived elsewhere and drops the card on close', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await openColorDialog();
    backend.archiveElsewhere(board.id);
    await colorDialog().getByRole('radio', { name: 'Violet' }).click();

    await expect
      .element(colorDialog().getByRole('alert'))
      .toHaveTextContent(
        'This board was archived on another device. Restore it from the archive to change it.',
      );

    await colorDialog().getByRole('button', { name: 'Close' }).click();
    await expect.element(boardCard()).not.toBeInTheDocument();
  });
});
