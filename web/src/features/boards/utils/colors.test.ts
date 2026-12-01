import { describe, expect, it } from 'vitest';

import {
  boardColors,
  fromColorMessage,
  leastUsedColor,
  toColorMessage,
} from '@/features/boards/utils/colors';
import { BoardColor } from '@/gen/habit/v1/board_pb';

describe('board colors', () => {
  it.each(boardColors)('round-trips %s', (color) => {
    expect(fromColorMessage(toColorMessage(color))).toBe(color);
  });

  it('shows an unspecified color as teal', () => {
    expect(fromColorMessage(BoardColor.UNSPECIFIED)).toBe('teal');
  });
});

describe('least used color', () => {
  it('picks the first color no board uses, then the least used one', () => {
    expect(leastUsedColor([])).toBe('teal');
    expect(leastUsedColor(['teal', 'blue'])).toBe('violet');
    expect(leastUsedColor([...boardColors, 'teal', 'violet'])).toBe('blue');
  });
});
