import { test as base } from '@playwright/test';
import type { Page } from '@playwright/test';

import { newAccount, signIn } from './identity';
import type { Account } from './identity';

type Fixtures = {
  alice: Account;
  bob: Account;
  signedIn: Page;
  openDevice: (account: Account) => Promise<Page>;
};

export const test = base.extend<Fixtures>({
  // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright reads fixture dependencies from this pattern
  alice: async ({}, use) => {
    await use(newAccount('Alice'));
  },

  // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright reads fixture dependencies from this pattern
  bob: async ({}, use) => {
    await use(newAccount('Bob'));
  },

  signedIn: async ({ page, alice }, use) => {
    await signIn(page, alice);
    await use(page);
  },

  openDevice: async ({ browser }, use) => {
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];

    await use(async (account) => {
      const context = await browser.newContext();

      contexts.push(context);

      const page = await context.newPage();

      await signIn(page, account);

      return page;
    });

    await Promise.all(contexts.map(async (context) => context.close()));
  },
});

export { expect } from '@playwright/test';
