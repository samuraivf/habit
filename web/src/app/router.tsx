import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import type { RouterHistory } from '@tanstack/react-router';

import { Activities, ArchivedBoards } from './routes/boards';
import { Root } from './routes/root';
import { Settings } from './routes/settings';

export function createAppRouter(history: RouterHistory) {
  const root = createRootRoute({ component: Root });

  const routeTree = root.addChildren([
    createRoute({ getParentRoute: () => root, path: '/', component: Activities }),
    createRoute({ getParentRoute: () => root, path: '/archive', component: ArchivedBoards }),
    createRoute({ getParentRoute: () => root, path: '/settings', component: Settings }),
  ]);

  return createRouter({ routeTree, history });
}

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation merges only interfaces
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
