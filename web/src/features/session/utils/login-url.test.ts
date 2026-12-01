import { describe, expect, it } from 'vitest';

import { loginURL } from '@/features/session/utils/login-url';

describe('login link', () => {
  it('sends the browser timezone, encoded', () => {
    expect(loginURL('America/Argentina/Buenos_Aires')).toBe(
      '/auth/login?timezone=America%2FArgentina%2FBuenos_Aires',
    );
  });
});
