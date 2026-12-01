import { boardCard, createBoard, uniqueName } from '../support/boards';
import { expect, test } from '../support/fixtures';
import { continueAs, signOut } from '../support/identity';

test('sign-in from localhost completes on the configured origin', async ({
  page,
  baseURL,
  alice,
}) => {
  const configured = new URL(baseURL ?? '');
  const alias = new URL(configured);

  alias.hostname = 'localhost';

  await page.goto(alias.toString());
  await page.getByRole('link', { name: 'Sign in with Google', exact: true }).click();
  await continueAs(page, alice);

  await expect(page).toHaveURL(configured.toString());
  await expect(page.getByRole('heading', { name: 'Activities', level: 1 })).toBeVisible();

  await page.reload();

  await expect(page.getByRole('heading', { name: 'Activities', level: 1 })).toBeVisible();
});

test('another account never sees the first workspace', async ({ signedIn, openDevice, bob }) => {
  const name = uniqueName('Private');

  await createBoard(signedIn, name);

  const other = await openDevice(bob);

  await expect(other.getByRole('heading', { name: 'Activities', level: 1 })).toBeVisible();
  await expect(boardCard(other, name)).toHaveCount(0);
});

test('signing out clears the workspace before the next account signs in', async ({
  signedIn: page,
  bob,
}) => {
  const name = uniqueName('Alice only');

  await createBoard(page, name);
  await signOut(page);

  await expect(boardCard(page, name)).toHaveCount(0);

  await page.reload();

  await expect(page.getByRole('link', { name: 'Sign in with Google', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Sign in with Google', exact: true }).click();
  await continueAs(page, bob);

  await expect(page.getByRole('heading', { name: 'Activities', level: 1 })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
});
