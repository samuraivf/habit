import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import type { Ref } from 'react';

import type { FieldControl } from '@/components/form-field';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import {
  customUnitItem,
  customUnitText,
  presetFor,
  unitGroups,
  unitMatch,
  unitPresets,
} from '../utils/units';

type UnitPickerProps = {
  ref: Ref<HTMLButtonElement>;
  control: FieldControl;
  value: string;
  onChange: (unit: string) => void;
  onBlur: () => void;
};

export function UnitPicker({ ref, control, value, onChange, onBlur }: UnitPickerProps) {
  const popupId = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  const custom = search !== '' && presetFor(search) === undefined;

  function choose(unit: string) {
    setOpen(false);
    setSearch('');
    onChange(unit);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);

        if (next) {
          requestAnimationFrame(() => {
            searchInput.current?.focus();
          });
        }

        if (!next) {
          setSearch('');
          onBlur();
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          {...control}
          ref={ref}
          type="button"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native select cannot hold the search field and the custom unit
          role="combobox"
          aria-expanded={open}
          aria-controls={popupId}
          onBlur={() => {
            if (!open) {
              onBlur();
            }
          }}
          onKeyDown={(event) => {
            const typed = customUnitText(event.key);

            if (!open && event.key.length === 1 && typed !== '') {
              event.preventDefault();
              setSearch(typed);
              setOpen(true);
              requestAnimationFrame(() => {
                searchInput.current?.focus();
              });
            }
          }}
          className="border-input bg-card hover:border-foreground-3 data-[state=open]:border-ring aria-invalid:border-danger ty-sm max-sm:ty-input flex h-[38px] w-full items-center gap-2 rounded-md border px-3 text-left transition-colors duration-150 max-sm:h-11"
        >
          <span className={value === '' ? 'text-muted-foreground flex-1' : 'flex-1'}>
            {value === '' ? 'Choose a unit' : value}
          </span>
          <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        id={popupId}
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-[260px] p-0"
      >
        <Command filter={unitMatch}>
          <CommandInput
            ref={searchInput}
            aria-label="Search units or type your own"
            placeholder="Search or type your own"
            value={search}
            onValueChange={(text) => {
              setSearch(customUnitText(text));
            }}
          />
          <CommandList aria-label="Units">
            <CommandEmpty>Type letters only, such as flights.</CommandEmpty>

            {unitGroups.map((group) => (
              <CommandGroup key={group} heading={group}>
                {unitPresets
                  .filter((preset) => preset.group === group)
                  .map((preset) => (
                    <CommandItem
                      key={preset.unit}
                      value={preset.unit}
                      keywords={[preset.unitSingular]}
                      onSelect={() => {
                        choose(preset.unit);
                      }}
                    >
                      <Check
                        className={preset.unit === value ? 'size-4' : 'invisible size-4'}
                        aria-hidden="true"
                      />
                      {preset.unit}
                    </CommandItem>
                  ))}
              </CommandGroup>
            ))}

            {custom && (
              <CommandGroup>
                <CommandItem
                  value={customUnitItem}
                  onSelect={() => {
                    choose(search);
                  }}
                >
                  <Plus aria-hidden="true" />
                  Use “{search}”
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
