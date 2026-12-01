import { cn } from 'cn';
import { CircleAlert } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';

export type FieldControl = {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
  'aria-errormessage': string | undefined;
};

type FormFieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  error: string | undefined;
  className?: string;
  children: (control: FieldControl) => ReactNode;
};

export function FormField({ label, hint, error, className, children }: FormFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const invalid = error !== undefined;
  const hintShown = !invalid && hint !== undefined;
  const described = hintShown ? hintId : undefined;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className="ty-sm font-medium">
        {label}
      </label>

      {children({
        id,
        'aria-invalid': invalid,
        'aria-describedby': invalid ? errorId : described,
        'aria-errormessage': invalid ? errorId : undefined,
      })}

      {hint !== undefined && (
        <p id={hintId} hidden={invalid} className="ty-xs text-muted-foreground">
          {hint}
        </p>
      )}

      {invalid && <FieldError id={errorId} message={error} />}
    </div>
  );
}

export function FieldError({ id, message }: { id?: string; message: string }) {
  return (
    <p id={id} className="ty-xs text-danger flex items-start gap-1.5">
      <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}
