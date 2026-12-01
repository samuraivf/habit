import { useId } from 'react';

import { Segmented } from '@/components/segmented';
import { useTheme } from '@/hooks/use-theme';

const appearanceOptions = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export function AppearanceSettings() {
  const id = useId();
  const [theme, setTheme] = useTheme();

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="bg-card shadow-e1 flex flex-col gap-4 rounded-xl border p-5 sm:p-6"
    >
      <h2 id={`${id}-title`} className="ty-h3">
        Appearance
      </h2>

      <div className="flex flex-col gap-1.5">
        <Segmented label="Theme" value={theme} options={appearanceOptions} onChange={setTheme} />
        <p className="ty-xs text-muted-foreground">
          Applies to this device. System follows your device setting.
        </p>
      </div>
    </section>
  );
}
