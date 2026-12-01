import { cn } from 'cn';
import { LoaderCircle, Plus } from 'lucide-react';

import { useShownBusy } from '@/hooks/use-shown-busy';

type RecordButtonProps = {
  label: string;
  text?: string;
  recording: boolean;
  blocked: boolean;
  full: boolean;
  describedBy?: string;
  className?: string;
  onRecord: () => void;
};

export function RecordButton({
  label,
  text,
  recording,
  blocked,
  full,
  describedBy,
  className,
  onRecord,
}: RecordButtonProps) {
  const shownRecording = useShownBusy(recording);
  const Icon = shownRecording ? LoaderCircle : Plus;
  const iconOnly = text === undefined;

  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={recording}
      aria-describedby={describedBy}
      disabled={full || blocked}
      onClick={onRecord}
      className={cn(
        'border-board/35 bg-board-tint text-board-ink inline-flex max-w-full min-w-0 flex-none items-center justify-center gap-1.5 rounded-lg border font-semibold',
        'hover:bg-board/15 hover:border-board/60 transition-[background-color,border-color,transform] duration-200 ease-out',
        'disabled:border-border disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:active:scale-100',
        shownRecording && 'cursor-progress',
        iconOnly
          ? '-m-px ml-0 w-16 self-stretch rounded-l-none active:bg-board/25'
          : 'min-h-10 px-3.5 py-2 ty-sm active:scale-95',
        className,
      )}
    >
      <Icon
        className={cn(
          iconOnly ? 'size-6' : 'size-4',
          'flex-none',
          shownRecording && 'animate-spin',
        )}
        strokeWidth={iconOnly ? 2.25 : 2}
        aria-hidden="true"
      />
      {text !== undefined && (
        <span className="min-w-0 wrap-anywhere">{shownRecording ? 'Saving…' : text}</span>
      )}
    </button>
  );
}
