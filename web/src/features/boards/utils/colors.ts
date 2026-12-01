import { BoardColor as BoardColorMessage } from '@/gen/habit/v1/board_pb';

import type { BoardColor } from '../types';

const messages = {
  teal: BoardColorMessage.TEAL,
  blue: BoardColorMessage.BLUE,
  violet: BoardColorMessage.VIOLET,
  rose: BoardColorMessage.ROSE,
  amber: BoardColorMessage.AMBER,
  green: BoardColorMessage.GREEN,
} as const satisfies Record<BoardColor, BoardColorMessage>;

export const boardColors = [
  'teal',
  'blue',
  'violet',
  'rose',
  'amber',
  'green',
] as const satisfies readonly BoardColor[];

export function fromColorMessage(value: BoardColorMessage): BoardColor {
  return boardColors.find((color) => messages[color] === value) ?? 'teal';
}

export function toColorMessage(color: BoardColor): BoardColorMessage {
  return messages[color];
}

export const colorNames = {
  teal: 'Teal',
  blue: 'Blue',
  violet: 'Violet',
  rose: 'Rose',
  amber: 'Amber',
  green: 'Green',
} as const satisfies Record<BoardColor, string>;

export function leastUsedColor(used: readonly BoardColor[]): BoardColor {
  const counts = boardColors.map((color) => used.filter((each) => each === color).length);
  const fewest = Math.min(...counts);

  return boardColors[counts.indexOf(fewest)] ?? 'teal';
}
