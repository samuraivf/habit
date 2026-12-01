import { BrandMark } from '@/components/brand-mark';

export function SessionLoading() {
  return (
    <main aria-busy="true" className="grid min-h-dvh place-items-center">
      <output className="reveal-when-slow flex items-center gap-3">
        <BrandMark className="animate-pulse" />
        <span className="sr-only">Opening your workspace</span>
      </output>
    </main>
  );
}
