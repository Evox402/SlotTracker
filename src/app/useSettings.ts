import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import type { Settings } from '../store/store';
import { store } from './store';

export function useSettings(): Settings | undefined {
  const [settings, setSettings] = useState<Settings>();
  useEffect(() => {
    const sub = liveQuery(() => store.settings.get()).subscribe({
      next: setSettings,
      error: (e) => {
        throw e;
      },
    });
    return () => sub.unsubscribe();
  }, []);
  return settings;
}

export const finishSetup = () => store.settings.put({ setupDone: true });
