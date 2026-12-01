import type { ReactNode } from 'react';

import type { Clients, TransportFactory } from './api-client';
import { ClientsContext, TransportContext } from './api-context';

export function TransportProvider({
  transport,
  children,
}: {
  transport: TransportFactory;
  children: ReactNode;
}) {
  return <TransportContext value={transport}>{children}</TransportContext>;
}

export function ClientsProvider({ clients, children }: { clients: Clients; children: ReactNode }) {
  return <ClientsContext value={clients}>{children}</ClientsContext>;
}
