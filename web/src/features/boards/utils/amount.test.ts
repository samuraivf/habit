import { describe, expect, it } from 'vitest';

import { formatThousandths, toThousandths } from '@/features/boards/utils/amount';

describe('amounts', () => {
  it.each([
    ['1', 1000n],
    ['0.1', 100n],
    ['0.125', 125n],
    ['999999999.999', 999_999_999_999n],
  ])('reads %s exactly', (decimal, thousandths) => {
    expect(toThousandths(decimal)).toBe(thousandths);
  });

  it('adds 0.1 and 0.2 without rounding', () => {
    expect(formatThousandths(toThousandths('0.1') + toThousandths('0.2'))).toBe('0.3');
  });

  it.each([
    [0n, '0'],
    [1500n, '1.5'],
    [1005n, '1.005'],
    [2000n, '2'],
  ])('formats %s as %s', (thousandths, decimal) => {
    expect(formatThousandths(thousandths)).toBe(decimal);
  });

  it.each(['', '-1', '1.2345', 'one'])('rejects %j', (decimal) => {
    expect(() => toThousandths(decimal)).toThrow('is not a decimal amount');
  });

  it('rejects negative stored amounts', () => {
    expect(() => formatThousandths(-1n)).toThrow('Amounts are never negative.');
  });
});
