export function filled(...values: string[]): boolean {
  return values.every((value) => /[\p{L}\p{N}]/u.test(value));
}
