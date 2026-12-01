import { Check } from 'lucide-react';
import { RadioGroup } from 'radix-ui';

import type { BoardColor } from '../types';
import { boardColors, colorNames } from '../utils/colors';

type ColorSwatchesProps = {
  label: string;
  value: BoardColor;
  onChange: (color: BoardColor) => void;
};

export function ColorSwatches({ label, value, onChange }: ColorSwatchesProps) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      orientation="horizontal"
      onValueChange={(next) => {
        const color = boardColors.find((candidate) => candidate === next);

        if (color) {
          onChange(color);
        }
      }}
      className="flex flex-wrap gap-2.5"
    >
      {boardColors.map((color) => (
        <RadioGroup.Item
          key={color}
          value={color}
          data-board-color={color}
          className="group text-foreground-2 data-[state=checked]:text-foreground ty-xs flex min-w-11 flex-col items-center gap-1.5 rounded-md py-1 focus-visible:outline-none"
        >
          <span className="bg-board grid size-8 place-items-center rounded-full text-white transition-shadow duration-150 group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-(--focus) group-data-[state=checked]:shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--bs)]">
            <RadioGroup.Indicator>
              <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            </RadioGroup.Indicator>
          </span>
          {colorNames[color]}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
