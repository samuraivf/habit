import type { Page, Request } from '@playwright/test';

type RpcMethod = {
  parent: { typeName: string };
  name: string;
};

function rpcPattern(method: RpcMethod): string {
  return `**/${method.parent.typeName}/${method.name}`;
}

export function isRequestTo(method: RpcMethod): (request: Request) => boolean {
  const path = `/${method.parent.typeName}/${method.name}`;

  return (request) => new URL(request.url()).pathname.endsWith(path);
}

export function countRequests(page: Page, method: RpcMethod): () => number {
  const matches = isRequestTo(method);
  let count = 0;

  page.on('request', (request) => {
    if (matches(request)) {
      count += 1;
    }
  });

  return () => count;
}

export function trackInFlight(page: Page): () => number {
  let count = 0;

  page.on('request', () => {
    count += 1;
  });
  page.on('requestfinished', () => {
    count -= 1;
  });
  page.on('requestfailed', () => {
    count -= 1;
  });

  return () => count;
}

export async function loseNextResponse(page: Page, method: RpcMethod): Promise<void> {
  await page.route(
    rpcPattern(method),
    async (route) => {
      const response = await route.fetch();

      await (response.ok() ? route.abort('failed') : route.fulfill({ response }));
    },
    { times: 1 },
  );
}

export async function failNextRequest(page: Page, method: RpcMethod): Promise<void> {
  await page.route(
    rpcPattern(method),
    async (route) => {
      await route.abort('failed');
    },
    { times: 1 },
  );
}

export async function holdNextRequest(page: Page, method: RpcMethod): Promise<() => void> {
  const released = Promise.withResolvers<'released'>();

  await page.route(
    rpcPattern(method),
    async (route) => {
      await released.promise;
      await route.continue();
    },
    { times: 1 },
  );

  return () => {
    released.resolve('released');
  };
}

export async function failRequests(page: Page, method: RpcMethod): Promise<() => Promise<void>> {
  const pattern = rpcPattern(method);

  await page.route(pattern, async (route) => {
    await route.abort('failed');
  });

  return async () => {
    await page.unroute(pattern);
  };
}

export async function holdAndFailNextRequest(page: Page, method: RpcMethod): Promise<() => void> {
  const released = Promise.withResolvers<'released'>();

  await page.route(
    rpcPattern(method),
    async (route) => {
      await released.promise;
      await route.abort('failed');
    },
    { times: 1 },
  );

  return () => {
    released.resolve('released');
  };
}
