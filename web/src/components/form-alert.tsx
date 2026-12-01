import { cn } from 'cn';

type FormAlertProps = {
  message: string | null | undefined;
  className?: string;
};

export function FormAlert({ message, className }: FormAlertProps) {
  if ((message ?? '') === '') {
    return null;
  }

  return (
    <p role="alert" className={cn('text-danger ty-sm', className)}>
      {message}
    </p>
  );
}
