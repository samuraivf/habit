import { cn } from 'cn';

type FormNoteProps = {
  message: string | null;
  className?: string;
};

export function FormNote({ message, className }: FormNoteProps) {
  if (message === null) {
    return null;
  }

  return <output className={cn('block text-foreground-2 ty-sm', className)}>{message}</output>;
}
