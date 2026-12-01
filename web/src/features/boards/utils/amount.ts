const scale = 1000n;

export function toThousandths(decimal: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,3}))?$/u.exec(decimal);

  if (!match) {
    throw new RangeError(`"${decimal}" is not a decimal amount.`);
  }

  const [, whole = '0', fraction = ''] = match;

  return BigInt(whole) * scale + BigInt(fraction.padEnd(3, '0'));
}

export function formatThousandths(value: bigint): string {
  if (value < 0n) {
    throw new RangeError('Amounts are never negative.');
  }

  const whole = (value / scale).toString();
  const fraction = (value % scale).toString().padStart(3, '0').replace(/0+$/u, '');

  return fraction ? `${whole}.${fraction}` : whole;
}
