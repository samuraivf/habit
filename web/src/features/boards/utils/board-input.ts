import type { BoardInput } from '../types';

export function sameBoardInput(left: BoardInput, right: BoardInput): boolean {
  return (
    left.name === right.name &&
    left.unit === right.unit &&
    left.clickAmount === right.clickAmount &&
    left.color === right.color
  );
}
