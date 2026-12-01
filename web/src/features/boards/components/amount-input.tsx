import type { Ref } from 'react';

import type { FieldControl } from '@/components/form-field';
import { SuffixInput } from '@/components/suffix-input';

import type { UnitLimits } from '../utils/units';
import { amountText } from '../utils/units';

type AmountInputProps = {
  control: FieldControl;
  name: string;
  value: string;
  limits: UnitLimits;
  suffix: string;
  className?: string;
  ref?: Ref<HTMLInputElement>;
  onChange: (value: string) => void;
  onBlur: () => void;
};

export function AmountInput({
  control,
  name,
  value,
  limits,
  suffix,
  className,
  ref,
  onChange,
  onBlur,
}: AmountInputProps) {
  return (
    <SuffixInput
      {...control}
      ref={ref}
      name={name}
      value={value}
      inputMode={limits.decimals === 0 ? 'numeric' : 'decimal'}
      autoComplete="off"
      suffix={suffix}
      className={className}
      onChange={(event) => {
        onChange(amountText(event.target.value, limits));
      }}
      onBlur={onBlur}
    />
  );
}
