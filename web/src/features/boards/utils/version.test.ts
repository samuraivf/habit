import { describe, expect, it } from 'vitest';

import { latestVersion } from './version';

describe('latestVersion', () => {
  it('keeps the newer of the loaded and the saved version', () => {
    expect(latestVersion(3n, 5n)).toBe(5n);
    expect(latestVersion(7n, 5n)).toBe(7n);
  });
});
