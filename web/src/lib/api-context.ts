import { createContext, useContext } from 'react';

import type { Clients, TransportFactory } from './api-client';

export const TransportContext = createContext<TransportFactory | null>(null);

export const ClientsContext = createContext<Clients | null>(null);

export function useTransport(): TransportFactory {
  const transport = useContext(TransportContext);

  if (!transport) {
    throw new Error('TransportProvider is missing.');
  }

  return transport;
}

export function useClients(): Clients {
  const clients = useContext(ClientsContext);

  if (!clients) {
    throw new Error('ClientsProvider is missing.');
  }

  return clients;
}
