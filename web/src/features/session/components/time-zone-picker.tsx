import { Check, ChevronsUpDown } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { timeZoneLabel, timeZoneOptions } from '../utils/time-zones';

type TimeZonePickerProps = {
  id: string;
  labelId: string;
  value: string;
  describedBy: string;
  onChange: (timeZone: string) => void;
};

export function TimeZonePicker({ id, labelId, value, describedBy, onChange }: TimeZonePickerProps) {
  const [open, setOpen] = useState(false);
  const [now] = useState(() => new Date());
  const options = useMemo(() => timeZoneOptions(value, now), [value, now]);
  const selected = options.find((option) => option.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native select cannot hold the search field
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-labelledby={`${labelId} ${id}-value`}
          aria-describedby={describedBy}
          className="border-input bg-card hover:border-foreground-3 data-[state=open]:border-ring ty-sm max-sm:ty-input flex h-[38px] w-full items-center gap-2 rounded-md border px-3 text-left transition-colors duration-150 max-sm:h-11"
        >
          <span id={`${id}-value`} className="min-w-0 flex-1 wrap-anywhere">
            {selected ? timeZoneLabel(selected) : value}
          </span>
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        id={`${id}-list`}
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-[300px] p-0"
      >
        <Command>
          <CommandInput aria-label="Search timezones" placeholder="Search timezones" />
          <CommandList aria-label="Timezones">
            <CommandEmpty>No timezone matches.</CommandEmpty>
            {options.map((option) => (
              <CommandItem
                key={option.id}
                value={option.id}
                keywords={[option.id.replaceAll('_', ' '), option.offset]}
                onSelect={() => {
                  setOpen(false);
                  onChange(option.id);
                }}
              >
                <Check
                  className={option.id === value ? 'size-4' : 'invisible size-4'}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {option.id.replaceAll('_', ' ')}
                </span>
                <span className="text-muted-foreground ty-xs">{option.offset}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
