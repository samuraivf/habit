import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { createFakeBackend } from '../support/fake-backend';
import { boardCard } from '../support/locators';
import { renderApp } from '../support/render-app';

async function openRename() {
  await boardCard().getByRole('button', { name: 'Board actions for Study' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
}

function renameDialog() {
  return page.getByRole('dialog', { name: 'Rename board' });
}

function name() {
  return renameDialog().getByRole('textbox', { name: 'Name' });
}

describe('renaming a board', () => {
  it('saves the name typed and submitted again while the first name saved', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await openRename();

    const release = backend.hold('updateBoard');

    await name().fill('Reading');
    await renameDialog().getByRole('button', { name: 'Save name' }).click();
    await name().fill('Writing');
    await renameDialog()
      .getByRole('button', { name: /^(Save name|Saving…)$/u })
      .click();

    release();
    await expect.element(renameDialog()).not.toBeInTheDocument();
    await expect.element(boardCard('Writing')).toBeVisible();
    expect(backend.boardOf(board.id)?.name).toBe('Writing');
  });

  it('saves the original name when it is submitted again while another name saved', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await openRename();

    const release = backend.hold('updateBoard');

    await name().fill('Reading');
    await renameDialog().getByRole('button', { name: 'Save name' }).click();
    await name().fill('Study');
    await renameDialog()
      .getByRole('button', { name: /^(Save name|Saving…)$/u })
      .click();

    release();
    await expect.element(renameDialog()).not.toBeInTheDocument();
    await expect.element(boardCard('Study')).toBeVisible();
    expect(backend.boardOf(board.id)?.name).toBe('Study');
  });

  it('keeps the dialog open with a note when the name changed while it saved', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);
    await openRename();

    const release = backend.hold('updateBoard');

    await name().fill('Reading');
    await renameDialog().getByRole('button', { name: 'Save name' }).click();
    await name().fill('Writing');

    release();
    await expect
      .element(renameDialog().getByRole('status'))
      .toHaveTextContent('The earlier name was saved. Save again to keep this one.');
    await expect.element(name()).toHaveValue('Writing');
    expect(backend.boardOf(board.id)?.name).toBe('Reading');
  });

  it('checks the name when the user leaves the field', async () => {
    const backend = createFakeBackend();

    backend.addBoard();
    await renderApp(backend);
    await openRename();
    await name().fill('#bad');
    await userEvent.tab();

    await expect.element(name()).toHaveAttribute('aria-invalid', 'true');
    await expect.element(renameDialog().getByText(/^Start with a letter or number/u)).toBeVisible();

    await name().fill('Reading');

    await expect.element(name()).toHaveAttribute('aria-invalid', 'false');
  });
});
