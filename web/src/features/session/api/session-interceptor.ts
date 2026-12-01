import { Code } from '@connectrpc/connect';
import type { Interceptor } from '@connectrpc/connect';

import { hasCode } from '@/lib/api-client';

export function sessionInterceptor(csrfToken: string, onUnauthenticated: () => void): Interceptor {
  return (next) => async (request) => {
    request.header.set('X-CSRF-Token', csrfToken);

    try {
      return await next(request);
    } catch (error: unknown) {
      if (hasCode(error, Code.Unauthenticated)) {
        onUnauthenticated();
      }

      throw error;
    }
  };
}
