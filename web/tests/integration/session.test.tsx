import { Code } from '@connectrpc/connect';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';

import { createFakeBackend } from '../support/fake-backend';
import { boardCard, chooseUnit, goToSection } from '../support/locators';
import { renderApp } from '../support/render-app';

function workspaceHeading() {
  return page.getByRole('heading', { name: 'Activities', level: 1 });
}

async function openSettings() {
  await goToSection('Settings');
}

function boardForm() {
  return page.getByRole('form', { name: 'Create an activity board' });
}

describe('session', () => {
  it('opens the workspace of a signed-in user', async () => {
    await renderApp();

    await expect.element(workspaceHeading()).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: 'No activity boards yet' }))
      .toBeVisible();

    await openSettings();
    await expect.element(page.getByText('Alice')).toBeVisible();
  });

  it('tells the user when the browser goes offline', async () => {
    await renderApp();

    await expect.element(workspaceHeading()).toBeVisible();

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    globalThis.dispatchEvent(new Event('offline'));

    await expect.element(page.getByText(/You’re offline/u)).toBeVisible();

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    globalThis.dispatchEvent(new Event('online'));

    await expect.element(page.getByText(/You’re offline/u)).not.toBeInTheDocument();
  });

  it('shows the loading state until the session answers', async () => {
    const backend = createFakeBackend();
    const release = backend.hold('getSession');

    await renderApp(backend);
    await expect.element(page.getByRole('status')).toHaveTextContent('Opening your workspace');

    release();
    await expect.element(workspaceHeading()).toBeVisible();
  });

  it('asks a signed-out visitor to sign in with their timezone', async () => {
    const backend = createFakeBackend();

    backend.signOut();
    await renderApp(backend);

    await expect.element(page.getByRole('heading', { name: 'Free time, planned.' })).toBeVisible();
    await expect
      .element(page.getByRole('link', { name: 'Sign in with Google' }))
      .toHaveAttribute('href', expect.stringMatching(/^\/auth\/login\?timezone=/u));
  });

  it('offers a retry when the session cannot be checked', async () => {
    const backend = createFakeBackend();

    backend.fail('getSession', Code.Unavailable);
    await renderApp(backend);

    await expect
      .element(page.getByRole('heading', { name: 'Couldn’t open your workspace' }))
      .toBeVisible();

    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.element(workspaceHeading()).toBeVisible();
  });

  it('signs out and forgets the workspace', async () => {
    const logout = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));

    await renderApp();
    await openSettings();
    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect.element(page.getByRole('heading', { name: 'Free time, planned.' })).toBeVisible();
    expect(logout).toHaveBeenCalledWith(
      '/auth/logout',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('does not show Saving… while signing out', async () => {
    const response = Promise.withResolvers<Response>();

    vi.spyOn(globalThis, 'fetch').mockReturnValue(response.promise);

    await renderApp();
    await openSettings();
    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect.element(page.getByRole('button', { name: /^Signing out/u })).toBeInTheDocument();
    await expect.element(page.getByText('Saving…')).not.toBeInTheDocument();

    response.resolve(new Response(null, { status: 204 }));

    await expect.element(page.getByRole('heading', { name: 'Free time, planned.' })).toBeVisible();
  });

  it('keeps the workspace when signing out fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 500 }));

    await renderApp();
    await openSettings();
    await page.getByRole('button', { name: 'Sign out' }).click();

    await expect
      .element(page.getByRole('alert'))
      .toMatchTextContent('You are still signed in. The server didn’t confirm the sign-out.');
    await expect
      .element(page.getByRole('heading', { name: 'Settings', level: 1 }))
      .toBeInTheDocument();
  });

  it('hides the workspace when the session expires and keeps the draft for after a new sign-in', async () => {
    const { backend } = await renderApp();

    await expect.element(workspaceHeading()).toBeVisible();
    backend.signOut();
    await page.getByRole('button', { name: 'New activity board' }).click();
    await boardForm().getByLabelText('Name').fill('Read');
    await chooseUnit(boardForm(), 'pages');
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect.element(page.getByText(/^Session expired\./u)).toBeVisible();
    await expect.element(workspaceHeading()).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('link', { name: 'Sign in again' }))
      .toHaveAttribute('target', '_blank');

    backend.signIn();
    await page.getByRole('button', { name: 'Check session' }).click();

    await expect.element(boardForm().getByLabelText('Name')).toHaveValue('Read');
    await boardForm().getByRole('button', { name: 'Create board' }).click();

    await expect.element(boardCard('Read')).toBeVisible();
    expect(backend.boardCount()).toBe(1);
  });

  it('loads the boards again after a new sign-in when they failed while the session was expired', async () => {
    const backend = createFakeBackend();

    backend.addBoard();

    await renderApp(backend);
    await expect.element(boardCard('Study')).toBeVisible();

    backend.signOut();
    globalThis.dispatchEvent(new Event('visibilitychange'));

    await expect.element(page.getByText(/^Session expired\./u)).toBeVisible();

    backend.signIn();
    await page.getByRole('button', { name: 'Check session' }).click();

    await expect.element(boardCard('Study')).toBeVisible();
    await expect
      .element(page.getByText('Your boards could not be loaded.'))
      .not.toBeInTheDocument();
  });

  it('warns when the session cannot be rechecked and clears the warning once it can', async () => {
    const { backend } = await renderApp();

    await expect.element(workspaceHeading()).toBeVisible();

    backend.fail('getSession', Code.Unavailable);
    globalThis.dispatchEvent(new Event('visibilitychange'));

    await expect.element(page.getByText(/^Session not checked\./u)).toBeVisible();

    await page.getByRole('button', { name: 'Check session' }).click();
    await expect.element(page.getByText(/^Session not checked\./u)).not.toBeInTheDocument();
    await expect.element(workspaceHeading()).toBeVisible();
  });
});
