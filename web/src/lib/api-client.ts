import { Code, ConnectError, createClient } from '@connectrpc/connect';
import type { Interceptor, Transport } from '@connectrpc/connect';
import { createConnectTransport } from '@connectrpc/connect-web';

import { BoardService } from '@/gen/habit/v1/board_pb';
import { EntryService } from '@/gen/habit/v1/entry_pb';
import { SessionService } from '@/gen/habit/v1/session_pb';

export type TransportFactory = (interceptors: Interceptor[]) => Transport;

export type Clients = ReturnType<typeof createClients>;

export const browserTransport: TransportFactory = (interceptors) =>
  createConnectTransport({
    baseUrl: globalThis.location.origin,
    useBinaryFormat: false,
    interceptors,
  });

export function createClients(transport: Transport) {
  return {
    session: createClient(SessionService, transport),
    boards: createClient(BoardService, transport),
    entries: createClient(EntryService, transport),
  };
}

export function hasCode(error: unknown, code: Code): boolean {
  return error instanceof ConnectError && error.code === code;
}

export function validationMessageOr(error: unknown, fallback: string): string {
  if (error instanceof ConnectError && error.code === Code.InvalidArgument) {
    return error.rawMessage;
  }

  return fallback;
}
