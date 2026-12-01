import { describe, expect, it } from 'vitest';

import { filled } from '@/features/boards/utils/required';

describe('required fields', () => {
  it('counts a value with a letter or digit as filled', () => {
    expect(filled('Study', 'hours', '1')).toBe(true);
    expect(filled('Study', '', '1')).toBe(false);
    expect(filled('  ')).toBe(false);
    expect(filled(',')).toBe(false);
  });
});
