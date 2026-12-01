import { cn } from 'cn';
import { useId } from 'react';
import type { ComponentProps } from 'react';

import { Input } from '@/components/ui/input';

type SuffixInputProps = ComponentProps<typeof Input> & {
  suffix: string;
};

export function SuffixInput({
  suffix,
  className,
  'aria-describedby': describedBy,
  ...props
}: SuffixInputProps) {
  const suffixId = useId();

  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <Input
        {...props}
        aria-describedby={describedBy === undefined ? suffixId : `${suffixId} ${describedBy}`}
        className="min-w-20 flex-1"
      />
      <span id={suffixId} className="text-muted-foreground ty-sm max-w-1/2 min-w-0 wrap-anywhere">
        {suffix}
      </span>
    </span>
  );
}
