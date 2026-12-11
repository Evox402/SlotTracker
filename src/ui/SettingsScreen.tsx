import { useEffect, useState } from 'react';
import { persistence } from '../app/persistence';
import { strings } from '../strings';

export function SettingsScreen() {
  const [persistent, setPersistent] = useState<boolean | null>(null);
  useEffect(() => {
    void persistence.then(setPersistent);
  }, []);
  const storage = persistent === null ? strings.settings.checking : persistent ? strings.settings.persistent : strings.settings.clearable;

  return (
    <main className="flex flex-col gap-[var(--space-stack)]">
      <h1 className="m-0 text-[length:var(--font-size-screen)] font-extrabold">{strings.settings.title}</h1>
      <ul className="m-0 list-none rounded-card bg-card px-4 py-1">
        <li className="flex items-center justify-between border-b border-line py-3.5">
          <span>{strings.settings.theme}</span>
          <span className="font-semibold text-muted">{strings.settings.themeValue}</span>
        </li>
        <li className="py-3.5 font-semibold" data-testid="storage-status">{storage}</li>
      </ul>
    </main>
  );
}
