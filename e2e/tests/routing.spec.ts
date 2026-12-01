import { expect, test } from '../support/fixtures';

const screens = [
  { path: '/archive', heading: 'Archive' },
  { path: '/settings', heading: 'Settings' },
];

for (const { path, heading } of screens) {
  test(`a direct link to ${path} opens that screen`, async ({ signedIn: page }) => {
    await page.goto(path);

    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();

    await page.reload();

    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
  });
}

test('a direct link opens the sign-in screen when signed out', async ({ page }) => {
  await page.goto('/settings');

  await expect(page.getByRole('link', { name: 'Sign in with Google', exact: true })).toBeVisible();
});

for (const path of ['/.git/config', '/.htpasswd', '/assets/.hidden', '/%2egit/config']) {
  test(`the dot path ${path} is not found`, async ({ request }) => {
    const response = await request.get(path);

    expect(response.status()).toBe(404);
    expect(await response.text()).not.toContain('<div id="root">');
  });
}
