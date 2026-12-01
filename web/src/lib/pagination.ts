export type Page<T> = {
  items: readonly T[];
  nextToken: string;
};

export async function collectPages<T>(load: (token: string) => Promise<Page<T>>): Promise<T[]> {
  const items: T[] = [];
  let token = '';

  do {
    // oxlint-disable-next-line no-await-in-loop -- each page needs the token returned by the previous one
    const page = await load(token);

    items.push(...page.items);
    token = page.nextToken;
  } while (token);

  return items;
}
