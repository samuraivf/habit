import { BrandMark } from '@/components/brand-mark';
import { DecorativeGrid } from '@/components/decorative-grid';

import { browserTimeZone, loginURL } from '../utils/login-url';

export function SignIn() {
  return (
    <main className="grid min-h-dvh place-items-center overflow-auto p-6">
      <div className="animate-in fade-in slide-in-from-bottom-2 flex w-full max-w-[400px] flex-col items-start gap-7 duration-300">
        <span className="flex items-center gap-3">
          <BrandMark />
          <span className="ty-h3">Habit</span>
        </span>

        <DecorativeGrid columns={14} colors={['teal', 'violet', 'green']} />

        <div className="flex flex-col gap-3">
          <h1 className="ty-display">Free time, planned.</h1>
          <p className="text-foreground-2">
            One private place for the activities you track, the time you plan, and the tasks and
            notes that come up along the way.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3">
          <a
            href={loginURL(browserTimeZone())}
            className="bg-card border-border-strong shadow-e1 hover:bg-muted ty-body flex h-12 w-full items-center justify-center gap-3 rounded-md border font-medium transition-colors duration-150 active:translate-y-px"
          >
            <span
              aria-hidden="true"
              className="border-muted-foreground text-foreground-2 ty-caption grid size-5 place-items-center rounded-full border border-dashed font-bold"
            >
              G
            </span>
            Sign in with Google
          </a>
          <p className="ty-xs text-muted-foreground">
            Private to you. Your first sign-in creates your workspace, and it is never shared.
          </p>
        </div>
      </div>
    </main>
  );
}
