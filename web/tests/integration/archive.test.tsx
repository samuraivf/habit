import { Code } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { createFakeBackend, today } from '../support/fake-backend';
import { boardCard, dayDialog, goToSection, recordButton } from '../support/locators';
import { renderApp } from '../support/render-app';

describe('archive', () => {
  it('moves a board to the archive and back', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard();

    await renderApp(backend);

    await page.getByRole('button', { name: 'Board actions for Study' }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();

    await expect.element(boardCard()).not.toBeInTheDocument();
    expect(backend.boardOf(board.id)?.archived).toBe(true);

    await goToSection('Archive');

    const archived = boardCard();

    await expect.element(archived.getByText('Read-only')).toBeVisible();
    await expect.element(archived.getByRole('button', { name: /^Add /u })).not.toBeInTheDocument();

    await archived.getByRole('button', { name: 'Restore Study' }).click();

    await expect.element(archived).not.toBeInTheDocument();
    await goToSection('Activities');
    await expect.element(recordButton()).toBeVisible();
  });

  it('shows a failed restore above the grid and restores on the next try', async () => {
    const backend = createFakeBackend();

    backend.addBoard({ archived: true });
    backend.fail('restoreBoard', Code.Unavailable);
    await renderApp(backend);
    await goToSection('Archive');

    const restore = boardCard().getByRole('button', { name: 'Restore Study' });

    await restore.click();

    const failure = boardCard().getByRole('alert');

    await expect.element(failure).toBeVisible();

    const grid = boardCard().getByRole('group', { name: /: the last 12 months/u });

    expect(failure.element().compareDocumentPosition(grid.element())).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );

    await restore.click();
    await expect.element(boardCard()).not.toBeInTheDocument();
  });

  it('shows the entries of an archived board without editors', async () => {
    const backend = createFakeBackend();
    const board = backend.addBoard({ archived: true });

    backend.addEntry(board.id, today(), 2000n);
    await renderApp(backend);
    await goToSection('Archive');

    await boardCard()
      .getByRole('button', { name: /: 2 hours, 1 entry$/u })
      .click();

    const entries = dayDialog().getByRole('list', { name: 'Entries' });

    await expect.element(entries.getByRole('listitem')).toMatchTextContent('2 hours');
    await expect.element(entries.getByRole('button')).not.toBeInTheDocument();
    await expect.element(entries.getByRole('textbox')).not.toBeInTheDocument();
    await expect
      .element(dayDialog().getByRole('button', { name: /^Add /u }))
      .not.toBeInTheDocument();
  });

  it('says a board was archived on another device without the server code', async () => {
    const backend = createFakeBackend();

    backend.addBoard();
    backend.fail('archiveBoard', Code.FailedPrecondition);
    await renderApp(backend);

    await page.getByRole('button', { name: 'Board actions for Study' }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();

    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('The board was not archived. It was already archived on another device.');
  });

  it('tells the user when the archive is empty', async () => {
    await renderApp();

    await goToSection('Archive');

    await expect.element(page.getByRole('heading', { name: 'Archive', level: 1 })).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Nothing archived' })).toBeVisible();

    await page.getByRole('link', { name: 'Go to Activities' }).click();
    await expect.element(page.getByRole('heading', { name: 'Activities', level: 1 })).toBeVisible();
  });
});
