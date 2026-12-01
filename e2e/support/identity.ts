import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

export type Account = {
  name: string;
  subject: string;
};

export function newAccount(name: string): Account {
  return { name, subject: `${name.toLowerCase()}-${crypto.randomUUID()}` };
}

export async function continueAs(page: Page, account: Account): Promise<void> {
  const subject = page.getByPlaceholder('Enter any user/subject');
  const claims = page.getByPlaceholder(/^Optional claims JSON value/u);
  const claimsValue = JSON.stringify({
    name: account.name,
    email: `${account.subject}@example.test`,
  });

  await expect(async () => {
    await subject.fill(account.subject);
    await claims.fill(claimsValue);

    await expect(subject).toHaveValue(account.subject, { timeout: 500 });
    await expect(claims).toHaveValue(claimsValue, { timeout: 500 });
  }).toPass();

  await page.getByRole('button', { name: 'Sign-in', exact: true }).click();
}

export async function signIn(page: Page, account: Account): Promise<void> {
  await page.goto('/');
  await page.getByRole('link', { name: 'Sign in with Google', exact: true }).click();
  await continueAs(page, account);

  await expect(workspaceHeading(page)).toBeVisible();
}

export async function signInAgainInPopup(page: Page, account: Account): Promise<void> {
  await expect(page.getByRole('alert').filter({ hasText: /^Session expired\./u })).toBeVisible();

  const popupOpened = page.waitForEvent('popup');

  await page.getByRole('link', { name: 'Sign in again', exact: true }).click();

  const popup = await popupOpened;

  await continueAs(popup, account);
  await expect(workspaceHeading(popup)).toBeVisible();
  await popup.close();

  await page.getByRole('button', { name: 'Check session', exact: true }).click();
}

export async function signOut(page: Page): Promise<void> {
  await openSection(page, 'Settings');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();

  await expect(page.getByRole('link', { name: 'Sign in with Google', exact: true })).toBeVisible();
}

export async function openSection(page: Page, title: string): Promise<void> {
  await page.getByRole('link', { name: title, exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
}

export async function openSettings(page: Page): Promise<Locator> {
  await openSection(page, 'Settings');

  return page.getByRole('region', { name: 'Workspace', exact: true });
}

function workspaceHeading(page: Page) {
  return page.getByRole('heading', { name: 'Activities', level: 1 });
}

export function weekStartOption(settings: Locator, day: 'Monday' | 'Sunday' | 'Saturday') {
  return settings
    .getByRole('radiogroup', { name: 'Week starts on', exact: true })
    .getByRole('radio', { name: day, exact: true });
}
