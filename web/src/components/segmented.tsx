import { cn } from 'cn';
import { RadioGroup } from 'radix-ui';

type SegmentedProps<Value extends string> = {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  onReselect?: (value: Value) => void;
  className?: string;
};

export function Segmented<Value extends string>({
  label,
  value,
  options,
  onChange,
  onReselect,
  className,
}: SegmentedProps<Value>) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      orientation="horizontal"
      onValueChange={(next) => {
        const option = options.find((candidate) => candidate.value === next);

        if (option) {
          onChange(option.value);
        }
      }}
      className={cn(
        'bg-muted flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-md border p-[3px]',
        className,
      )}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          onClick={() => {
            if (option.value === value) {
              onReselect?.(option.value);
            }
          }}
          className="text-foreground-2 hover:text-foreground data-[state=checked]:bg-card data-[state=checked]:text-foreground data-[state=checked]:shadow-e1 ty-sm flex h-7 shrink-0 items-center justify-center rounded-sm px-3 font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 max-sm:h-9 max-sm:px-3.5"
        >
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
