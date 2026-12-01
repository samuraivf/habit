import { cn } from 'cn';

const squares = [
  { id: 'top-left', opacity: 'opacity-100' },
  { id: 'top-right', opacity: 'opacity-55' },
  { id: 'bottom-left', opacity: 'opacity-30' },
  { id: 'bottom-right', opacity: 'opacity-100' },
] as const;

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'bg-primary grid size-7 shrink-0 grid-cols-[9px_9px] content-center justify-center gap-0.5 rounded-md',
        className,
      )}
    >
      {squares.map((square) => (
        <span
          key={square.id}
          className={cn('bg-primary-foreground size-[9px] rounded-[2px]', square.opacity)}
        />
      ))}
    </span>
  );
}
