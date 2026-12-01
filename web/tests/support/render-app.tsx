import { createMemoryHistory } from '@tanstack/react-router';
import { vi } from 'vitest';
import { render } from 'vitest-browser-react';

import { App } from '@/app';

import { createFakeBackend } from './fake-backend';
import type { FakeBackend } from './fake-backend';

export async function renderApp(backend: FakeBackend = createFakeBackend()) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

  const screen = await render(
    <App transport={backend.transport} history={createMemoryHistory({ initialEntries: ['/'] })} />,
  );

  return { backend, screen };
}
