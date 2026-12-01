import { useEffect, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export const themes = ['system', 'light', 'dark'] as const;

export type Theme = (typeof themes)[number];

const storageKey = 'habit.theme';
const darkQuery = '(prefers-color-scheme: dark)';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const switchingClass = 'theme-switching';
const listeners = new Set<() => void>();
let chosen: Theme | null = null;
let switching = 0;

export function useTheme(): [Theme, (theme: Theme) => void] {
  return [useSyncExternalStore(subscribe, storedTheme), chooseTheme];
}

export function useThemeSync() {
  useEffect(() => {
    const media = globalThis.matchMedia(darkQuery);

    applyTheme(storedTheme());
    media.addEventListener('change', followSystem);
    globalThis.addEventListener('storage', followOtherTab);

    return () => {
      media.removeEventListener('change', followSystem);
      globalThis.removeEventListener('storage', followOtherTab);
    };
  }, []);
}

function chooseTheme(next: Theme) {
  switchTheme(() => {
    chosen = persist(next) ? null : next;
    flushSync(notify);
    applyTheme(next);
  });
}

function followSystem() {
  if (storedTheme() !== 'system') {
    return;
  }

  switchTheme(() => {
    applyTheme('system');
  });
}

function followOtherTab(event: StorageEvent) {
  if (event.key !== storageKey && event.key !== null) {
    return;
  }

  switchTheme(() => {
    chosen = null;
    flushSync(notify);
    applyTheme(storedTheme());
  });
}

function switchTheme(update: () => void) {
  switching += 1;
  document.documentElement.classList.add(switchingClass);

  if (!crossfades()) {
    update();
    flushStyles();
    settled();

    return;
  }

  void settle(document.startViewTransition(update));
}

function crossfades(): boolean {
  return (
    'startViewTransition' in document &&
    document.visibilityState === 'visible' &&
    !globalThis.matchMedia(reducedMotionQuery).matches
  );
}

async function settle(transition: ViewTransition) {
  try {
    const [, finished] = await Promise.allSettled([transition.ready, transition.finished]);

    if (finished.status === 'rejected') {
      throw finished.reason;
    }
  } finally {
    settled();
  }
}

function settled() {
  switching -= 1;

  if (switching === 0) {
    document.documentElement.classList.remove(switchingClass);
  }
}

function flushStyles(): string {
  return getComputedStyle(document.documentElement).color;
}

function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && globalThis.matchMedia(darkQuery).matches);

  document.documentElement.classList.toggle('dark', dark);
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);

  return () => {
    listeners.delete(onChange);
  };
}

function notify() {
  for (const listener of listeners) {
    listener();
  }
}

function persist(theme: Theme): boolean {
  try {
    localStorage.setItem(storageKey, theme);

    return true;
  } catch {
    return false;
  }
}

function storedTheme(): Theme {
  if (chosen) {
    return chosen;
  }

  try {
    const stored = localStorage.getItem(storageKey);

    return themes.find((theme) => theme === stored) ?? 'system';
  } catch {
    return 'system';
  }
}
