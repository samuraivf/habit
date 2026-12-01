import { expect, test } from '../support/fixtures';

const traceScreenshotsInjectStyles = { mode: 'retain-on-failure', screenshots: false } as const;

test.use({ trace: traceScreenshotsInjectStyles });

test('dialog stylesheets apply under the content security policy', async ({ signedIn: page }) => {
  await page.evaluate(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      if (event.effectiveDirective === 'style-src-elem') {
        document.documentElement.dataset.blockedStylesheet = event.sample;
      }
    });
  });

  await page.getByRole('button', { name: 'New activity board', exact: true }).first().click();

  await expect(page.getByRole('dialog', { name: 'New activity board' })).toBeVisible();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await expect(page.locator('html')).not.toHaveAttribute('data-blocked-stylesheet');
});
