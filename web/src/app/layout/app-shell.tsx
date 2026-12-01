import { useIsMutating } from '@tanstack/react-query';
import { Link, useRouterState } from '@tanstack/react-router';
import { cn } from 'cn';
import { CloudOff, LoaderCircle, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';

import { BrandMark } from '@/components/brand-mark';
import { useOnline } from '@/hooks/use-online';
import { useShownBusy } from '@/hooks/use-shown-busy';

import { sectionTitle, sections } from './navigation';

type AppShellProps = {
  notice: ReactNode;
  hidden: boolean;
  children: ReactNode;
};

export function AppShell({ notice, hidden, children }: AppShellProps) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const online = useOnline();

  return (
    <>
      {notice}

      <div hidden={hidden} className="min-h-dvh md:flex">
        <aside className="bg-card sticky top-0 hidden h-dvh w-[84px] shrink-0 flex-col gap-0.5 border-r px-2 py-3.5 md:flex lg:w-[232px] lg:px-3 lg:py-4">
          <span className="ty-h3 flex items-center gap-2.5 pt-1.5 pb-[18px] max-lg:justify-center lg:px-2.5">
            <BrandMark />
            <span className="max-lg:sr-only">Habit</span>
          </span>

          <nav aria-label="Main" className="flex flex-col gap-0.5">
            {sections.map(({ to, title, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                activeProps={{ 'aria-current': 'page' }}
                className="text-foreground-2 hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground ty-caption lg:ty-sm flex h-[58px] flex-col items-center justify-center gap-1 rounded-md font-medium transition-colors duration-150 lg:h-10 lg:flex-row lg:justify-start lg:gap-3 lg:px-3"
              >
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {title}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="bg-card md:bg-background/85 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b pr-2 pl-4 backdrop-blur md:h-16 md:px-6 lg:px-8">
            <BrandMark className="md:hidden" />
            <h1 className="ty-h3 md:ty-title min-w-0 wrap-anywhere">{sectionTitle(pathname)}</h1>
            <SyncStatus online={online} />
          </header>

          {!online && (
            <output className="border-warn-border bg-warn-bg ty-sm md:ty-sm flex items-center gap-2.5 border-b px-4 py-2.5 md:px-6 lg:px-8">
              <WifiOff className="text-warn size-4 shrink-0" aria-hidden="true" />
              You’re offline. Recording needs a connection. What you type stays on screen until
              you’re back.
            </output>
          )}

          <main className="flex-1 px-4 pt-4 pb-24 md:px-6 md:pt-6 md:pb-10 lg:px-8 lg:pt-7 lg:pb-12">
            <div className="animate-in fade-in mx-auto w-full max-w-[1240px] duration-200">
              {children}
            </div>
          </main>
        </div>

        <nav
          aria-label="Sections"
          className="bg-card fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-3 border-t px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {sections.map(({ to, title, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true }}
              activeProps={{ 'aria-current': 'page' }}
              className="text-muted-foreground aria-[current=page]:text-foreground ty-caption mx-0.5 my-1.5 flex flex-col items-center justify-center gap-[3px] rounded-[10px] font-medium"
            >
              <Icon className="size-5" aria-hidden="true" />
              {title}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}

function SyncStatus({ online }: { online: boolean }) {
  const saving = useShownBusy(
    useIsMutating({ predicate: (mutation) => mutation.meta?.ownStatus !== true }) > 0,
  );
  const state = syncState(online, saving);

  return (
    <output
      className={cn(
        'ml-auto flex h-[30px] shrink-0 items-center gap-1.5 rounded-full px-2.5 ty-sm transition-colors duration-150',
        state === 'saved' && 'invisible',
        state === 'saving' && 'bg-muted text-foreground-2',
        state === 'offline' && 'bg-warn-bg text-warn',
      )}
    >
      {state === 'saving' && (
        <>
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          Saving…
        </>
      )}

      {state === 'offline' && (
        <>
          <CloudOff className="size-3.5" aria-hidden="true" />
          Offline
        </>
      )}
    </output>
  );
}

function syncState(online: boolean, saving: boolean): 'offline' | 'saving' | 'saved' {
  if (!online) {
    return 'offline';
  }

  return saving ? 'saving' : 'saved';
}
