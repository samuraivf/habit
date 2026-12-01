import { createBrowserHistory } from '@tanstack/react-router';
import { setNonce } from 'get-nonce';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app';
import { browserTransport } from './lib/api-client';

import './styles.css';

const nonce = document.querySelector<HTMLMetaElement>('meta[name="csp-nonce"]')?.nonce;

if (nonce !== undefined && nonce !== '') {
  setNonce(nonce);
}

const container = document.querySelector('#root');

if (!container) {
  throw new Error('The application root is missing.');
}

createRoot(container).render(
  <StrictMode>
    <App transport={browserTransport} history={createBrowserHistory()} />
  </StrictMode>,
);
