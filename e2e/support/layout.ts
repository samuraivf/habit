import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));

  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
}

export async function expectBelow(field: Locator, message: Locator): Promise<void> {
  const fieldBox = await field.boundingBox();
  const messageBox = await message.boundingBox();

  if (!fieldBox || !messageBox) {
    throw new Error('The field and its message must both be visible.');
  }

  const fieldBottom = fieldBox.y + fieldBox.height;

  expect(messageBox.y).toBeGreaterThanOrEqual(fieldBottom);
  expect(messageBox.y - fieldBottom).toBeLessThan(24);
  expect(Math.abs(messageBox.x - fieldBox.x)).toBeLessThan(24);
}

export async function expectNoInnerHorizontalScroll(element: Locator): Promise<void> {
  const overflowing = await element.evaluate((root) =>
    [root, ...root.querySelectorAll('*')]
      .filter((node) => node.scrollWidth > node.clientWidth && node.clientWidth > 0)
      .filter((node) => ['auto', 'scroll'].includes(getComputedStyle(node).overflowX))
      .map((node) => `${node.tagName} ${String(node.scrollWidth)} > ${String(node.clientWidth)}`),
  );

  expect(overflowing).toEqual([]);
}
