import { Check, LoaderCircle } from 'lucide-react';
import { useId } from 'react';

import { RetryAlert } from '@/components/retry-alert';
import { Segmented } from '@/components/segmented';

import { useWorkspaceSettings } from '../hooks/use-workspace-settings';
import type { Identity } from '../types';
import { weekStartOptions } from '../utils/weekdays';
import { TimeZonePicker } from './time-zone-picker';

type WorkspaceSettingsProps = {
  identity: Identity;
  onSaved: () => Promise<void>;
};

export function WorkspaceSettings({ identity, onSaved }: WorkspaceSettingsProps) {
  const id = useId();
  const { settings, saving, saved, error, save, retry } = useWorkspaceSettings(identity, onSaved);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="bg-card shadow-e1 flex flex-col gap-4 rounded-xl border p-5 sm:p-6"
    >
      <div className="flex items-center gap-3">
        <h2 id={`${id}-title`} className="ty-h3">
          Workspace
        </h2>
        <output className="text-muted-foreground ty-sm ml-auto flex items-center gap-1.5">
          {saving && (
            <>
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
              Saving…
            </>
          )}

          {saved && (
            <>
              <Check className="text-ok size-3.5" aria-hidden="true" />
              Saved
            </>
          )}
        </output>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <label id={`${id}-zone-label`} htmlFor={`${id}-zone`} className="ty-sm font-medium">
            Timezone
          </label>
          <TimeZonePicker
            id={`${id}-zone`}
            labelId={`${id}-zone-label`}
            value={settings.timeZone}
            describedBy={`${id}-zone-hint`}
            onChange={(timeZone) => {
              save({ timeZone });
            }}
          />
          <p id={`${id}-zone-hint`} className="ty-xs text-muted-foreground">
            Day totals and the start of each day use this.
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="ty-sm font-medium">Week starts on</span>
          <Segmented
            label="Week starts on"
            value={settings.weekStart}
            options={weekStartOptions}
            onChange={(weekStart) => {
              save({ weekStart });
            }}
            onReselect={(weekStart) => {
              save({ weekStart });
            }}
          />
        </div>
      </div>

      {error !== null && <RetryAlert message={error} action="Try again" onRetry={retry} />}
    </section>
  );
}
