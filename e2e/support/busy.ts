import type { Page } from '@playwright/test';

export type BusyTimes = {
  submitted: number | undefined;
  shown: number | undefined;
  hidden: number | undefined;
};

export async function watchBusyText(page: Page, text: string): Promise<void> {
  await page.evaluate((watched) => {
    const marks = document.documentElement.dataset;

    delete marks.busySubmitted;
    delete marks.busyShown;
    delete marks.busyHidden;

    function busyShown(): boolean {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);

      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const closing = node.parentElement?.closest('[role="dialog"][data-state="closed"]');

        if ((node.textContent ?? '').includes(watched) && closing === null) {
          return true;
        }
      }

      return false;
    }

    document.addEventListener(
      'submit',
      () => {
        marks.busySubmitted ??= String(performance.now());
      },
      true,
    );
    new MutationObserver(() => {
      if (busyShown()) {
        marks.busyShown ??= String(performance.now());
      } else if (marks.busyShown !== undefined) {
        marks.busyHidden ??= String(performance.now());
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['data-state'],
    });
  }, text);
}

export async function busyTimes(page: Page): Promise<BusyTimes> {
  const marks = await page.evaluate(() => ({
    submitted: document.documentElement.dataset.busySubmitted,
    shown: document.documentElement.dataset.busyShown,
    hidden: document.documentElement.dataset.busyHidden,
  }));

  return {
    submitted: markTime(marks.submitted),
    shown: markTime(marks.shown),
    hidden: markTime(marks.hidden),
  };
}

function markTime(mark: string | undefined): number | undefined {
  return mark === undefined ? undefined : Number(mark);
}
