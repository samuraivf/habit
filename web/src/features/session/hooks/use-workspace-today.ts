import { useEffect, useState } from 'react';

import { workspaceDate } from '@/utils/calendar';

export function useWorkspaceToday(timeZone: string): string {
  const [today, setToday] = useState(() => workspaceDate(timeZone, new Date()));

  useEffect(() => {
    const refresh = () => {
      setToday(workspaceDate(timeZone, new Date()));
    };

    const timer = globalThis.setInterval(refresh, 1000);

    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);

    return () => {
      globalThis.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [timeZone]);

  return today;
}
