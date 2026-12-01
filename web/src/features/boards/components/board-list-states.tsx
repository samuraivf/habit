import { Link } from '@tanstack/react-router';
import { Archive, Plus } from 'lucide-react';

import { DecorativeGrid } from '@/components/decorative-grid';
import { RetryAlert } from '@/components/retry-alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export function BoardsLoading({ view }: { view: 'active' | 'archived' }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading your boards"
      className="reveal-when-slow flex flex-col gap-4"
    >
      {[0, 1].map((index) => (
        <div
          key={index}
          className={
            view === 'active'
              ? 'bg-card shadow-e1 grid gap-4 rounded-xl border p-4 lg:px-6 lg:py-5 xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-7'
              : 'flex flex-col gap-4 rounded-xl border border-dashed p-4 lg:px-6 lg:py-5'
          }
        >
          <div className="flex flex-col gap-4">
            <Skeleton className="h-10 w-40" />
            {view === 'active' && (
              <div className="grid gap-4 md:max-xl:grid-cols-2 md:max-xl:gap-x-6">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            )}
          </div>
          <Skeleton className="h-[180px] w-full" />
        </div>
      ))}
    </div>
  );
}

export function BoardsFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <RetryAlert message="Your boards could not be loaded." action="Try again" onRetry={onRetry} />
  );
}

export function ActivitiesEmpty({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="bg-card shadow-e1 flex flex-col items-center gap-3.5 rounded-xl border px-6 py-12 text-center">
      <DecorativeGrid columns={7} colors={['teal', 'violet', 'amber']} />
      <h2 className="ty-h3">No activity boards yet</h2>
      <p className="text-muted-foreground ty-sm max-w-[420px]">
        A board tracks one activity in your own unit: hours of study, guitar sessions, kilometres
        run. Each tap records one amount, and every day fills a square of your year.
      </p>
      <Button onClick={onCreate}>
        <Plus aria-hidden="true" />
        New activity board
      </Button>
    </div>
  );
}

export function ArchiveEmpty() {
  return (
    <div className="bg-card shadow-e1 flex flex-col items-center gap-3.5 rounded-xl border px-6 py-12 text-center">
      <Archive className="text-muted-foreground size-6" aria-hidden="true" />
      <h2 className="ty-h3">Nothing archived</h2>
      <p className="text-muted-foreground ty-sm max-w-[420px]">
        When you archive a board from Activities, it moves here with all its history.
      </p>
      <Button variant="secondary" asChild>
        <Link to="/">Go to Activities</Link>
      </Button>
    </div>
  );
}
