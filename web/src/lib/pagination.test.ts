import { describe, expect, it } from 'vitest';

import { collectPages } from '@/lib/pagination';
import type { Page } from '@/lib/pagination';

function pagedSource(pages: Page<number>[]) {
  const tokens: string[] = [];
  const remaining = [...pages];

  async function load(token: string): Promise<Page<number>> {
    tokens.push(token);

    const next = remaining.shift();

    if (next === undefined) {
      throw new Error(`No page left for token ${token}.`);
    }

    return next;
  }

  return { tokens, load };
}

describe('pagination', () => {
  it('follows page tokens until the last page', async () => {
    const source = pagedSource([
      { items: [1, 2], nextToken: 'b' },
      { items: [3], nextToken: '' },
    ]);

    const items = await collectPages(source.load);

    expect(items).toStrictEqual([1, 2, 3]);
    expect(source.tokens).toStrictEqual(['', 'b']);
  });
});
