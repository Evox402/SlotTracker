import { useState } from 'react';
import { useStorageStatus } from '../app/persistence';
import type { Category } from '../store/store';
import { strings } from '../strings';
import { CategoryList } from './CategoryList';

type Tab = 'week' | 'categories' | 'settings';
const TABS: Tab[] = ['week', 'categories', 'settings'];

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-stack">
      <h1 className="text-[28px] font-extrabold">{title}</h1>
      {children}
    </div>
  );
}

function SettingsScreen() {
  const status = useStorageStatus();
  const text = {
    checking: strings.settings.checking,
    persistent: strings.settings.persistent,
    'may-be-cleared': strings.settings.mayBeCleared,
  }[status];
  return (
    <Screen title={strings.settings.title}>
      <p className="rounded-card border border-line bg-card px-4 py-3">
        {strings.settings.storage}: {text}
      </p>
    </Screen>
  );
}

export function Shell({ categories }: { categories: Category[] }) {
  const [tab, setTab] = useState<Tab>('week');
  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      <main className="flex-1 px-page pt-8 pb-6">
        {tab === 'week' && (
          <Screen title={strings.week.title}>
            <p className="text-muted">{strings.week.placeholder}</p>
          </Screen>
        )}
        {tab === 'categories' && (
          <Screen title={strings.categories.title}>
            <CategoryList categories={categories} />
          </Screen>
        )}
        {tab === 'settings' && <SettingsScreen />}
      </main>
      <nav aria-label={strings.tabs.label} className="sticky bottom-0 flex border-t border-line bg-card">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-current={tab === t ? 'page' : undefined}
            onClick={() => setTab(t)}
            className={`min-h-[56px] flex-1 text-small ${tab === t ? 'font-extrabold text-ink' : 'text-muted'}`}
          >
            {strings.tabs[t]}
          </button>
        ))}
      </nav>
    </div>
  );
}
