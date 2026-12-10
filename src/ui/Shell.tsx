import { useState } from 'react';
import { useStorageStatus } from '../app/persistence';
import type { Category, Settings, SlotRecord } from '../store/store';
import { strings } from '../strings';
import { currentWeek, usePlan } from '../app/usePlan';
import { useRunningSlot, useTimeUpAlert, useWeekView } from '../app/useSlots';
import { CategoryManager } from './CategoryManager';
import { PlanScreen } from './PlanScreen';
import { TimerScreen } from './TimerScreen';
import { WeekScreen } from './WeekScreen';

type Tab = 'week' | 'categories' | 'settings';
const TABS: Tab[] = ['week', 'categories', 'settings'];

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-stack">
      <h1 className="text-title font-extrabold">{title}</h1>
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

export function Shell({ categories, settings }: { categories: Category[]; settings: Settings }) {
  const { loading, slot } = useRunningSlot();
  useTimeUpAlert(slot);
  if (loading) return null;
  // Reopening the app while a slot runs lands on its timer.
  return <ShellTabs categories={categories} settings={settings} running={slot} startOnTimer={!!slot} />;
}

function ShellTabs({
  categories,
  settings,
  running,
  startOnTimer,
}: {
  categories: Category[];
  settings: Settings;
  running: SlotRecord | undefined;
  startOnTimer: boolean;
}) {
  const [tab, setTab] = useState<Tab>('week');
  const [planning, setPlanning] = useState(false);
  const [timerOpen, setTimerOpen] = useState(startOnTimer);
  const weekStart = currentWeek();
  const { loading, plan } = usePlan(weekStart);
  const view = useWeekView();
  let content: React.ReactNode;
  if (running && timerOpen) {
    content = (
      <TimerScreen
        slot={running}
        category={categories.find((c) => c.id === running.categoryId)}
        onBack={() => setTimerOpen(false)}
      />
    );
  } else if (planning) {
    if (loading || !view) return null;
    content = (
      <PlanScreen
        weekStart={weekStart}
        categories={categories}
        plan={plan}
        max={settings.maxPerCategory}
        locked={view.locked}
        onBack={() => setPlanning(false)}
        onSaved={() => setPlanning(false)}
      />
    );
  } else {
    content = (
      <main className="px-page pt-8 pb-6">
        {tab === 'week' && (
          <WeekScreen
            categories={categories}
            defaultLengthMin={settings.defaultLengthMin}
            onPlan={() => setPlanning(true)}
            onOpenTimer={() => setTimerOpen(true)}
          />
        )}
        {tab === 'categories' && (
          <Screen title={strings.categories.title}>
            <CategoryManager categories={categories} />
          </Screen>
        )}
        {tab === 'settings' && <SettingsScreen />}
      </main>
    );
  }
  // Timer and Plan are pushed within the Week tab and keep the tab bar (DESIGN.md Navigation).
  const pushed = (running && timerOpen) || planning;
  const active = pushed ? 'week' : tab;
  return (
    <div className="mx-auto flex min-h-dvh max-w-app flex-col">
      <div className="flex-1">{content}</div>
      <nav aria-label={strings.tabs.label} className="sticky bottom-0 flex border-t border-line bg-card">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-current={active === t ? 'page' : undefined}
            onClick={() => {
              setTab(t);
              setPlanning(false);
              setTimerOpen(false);
            }}
            className={`min-h-tab flex-1 text-small ${active === t ? 'font-extrabold text-ink' : 'text-muted'}`}
          >
            {strings.tabs[t]}
          </button>
        ))}
      </nav>
    </div>
  );
}
