(() => {
  let stored = 'system';

  try {
    stored = localStorage.getItem('habit.theme') ?? 'system';
  } catch {
    stored = 'system';
  }

  const dark =
    stored === 'dark' ||
    (stored !== 'light' && globalThis.matchMedia('(prefers-color-scheme: dark)').matches);

  document.documentElement.classList.toggle('dark', dark);
})();
