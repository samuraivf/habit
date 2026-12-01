import { Code, ConnectError } from '@connectrpc/connect';
import { describe, expect, it } from 'vitest';

import { validationMessageOr, hasCode } from '@/lib/api-client';

describe('api errors', () => {
  it('shows the server message only for invalid input', () => {
    expect(
      validationMessageOr(new ConnectError('name: too long', Code.InvalidArgument), 'fallback'),
    ).toBe('name: too long');
    expect(validationMessageOr(new ConnectError('board changed', Code.Aborted), 'fallback')).toBe(
      'fallback',
    );
    expect(validationMessageOr(new Error('Failed to fetch'), 'fallback')).toBe('fallback');
    expect(validationMessageOr('broken', 'fallback')).toBe('fallback');
  });

  it('matches codes only on connect errors', () => {
    expect(hasCode(new ConnectError('', Code.Unauthenticated), Code.Unauthenticated)).toBe(true);
    expect(hasCode(new ConnectError('', Code.Aborted), Code.Unauthenticated)).toBe(false);
    expect(hasCode(new Error('offline'), Code.Unauthenticated)).toBe(false);
  });
});
