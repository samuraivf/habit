(() => {
  function storedTheme() {
    try {
      return localStorage.getItem('habit.theme') ?? 'system';
    } catch {
      return 'system';
    }
  }

  const stored = storedTheme();

  const dark =
    stored === 'dark' ||
    (stored !== 'light' && globalThis.matchMedia('(prefers-color-scheme: dark)').matches);

  document.documentElement.classList.toggle('dark', dark);
})();
