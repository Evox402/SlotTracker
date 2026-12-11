import { useState } from 'react';
import { dismissError, useError } from '../app/errors';
import { WeekProvider, useWeek } from '../app/week-context';
import { nextWeek } from '../domain/week';
import { strings } from '../strings';
import { CategoryList } from './CategoryList';
import { PlanScreen } from './PlanScreen';
import { SettingsScreen } from './SettingsScreen';
import { SetupScreen } from './SetupScreen';
import { TabBar, type Tab } from './TabBar';
import { TimerScreen } from './TimerScreen';
import { WeekScreen } from './WeekScreen';

type Overlay = 'timer' | 'plan' | 'plan-next' | null;

function Shell() {
  const { data, view } = useWeek();
  const [tab, setTab] = useState<Tab>('week');
  const [overlay, setOverlay] = useState<Overlay>(null);

  if (!data.settings.setupDone) return <Frame>{<SetupScreen />}</Frame>;

  const select = (next: Tab) => {
    setOverlay(null);
    setTab(next);
  };

  let screen;
  if (tab === 'categories') {
    screen = (
      <main className="flex flex-col gap-[var(--space-stack)]">
        <h1 className="m-0 text-[length:var(--font-size-screen)] font-extrabold">{strings.categories.title}</h1>
        <CategoryList />
      </main>
    );
  } else if (tab === 'settings') screen = <SettingsScreen />;
  else if (overlay === 'timer' && view.running) screen = <TimerScreen onClose={() => setOverlay(null)} />;
  else if (overlay === 'plan') screen = <PlanScreen onBack={() => setOverlay(null)} onSaved={() => setOverlay(null)} />;
  else if (overlay === 'plan-next') screen = <PlanScreen target={nextWeek(view.weekStart)} onBack={() => setOverlay(null)} onSaved={() => setOverlay(null)} />;
  else screen = <WeekScreen onOpenTimer={() => setOverlay('timer')} onOpenPlan={() => setOverlay('plan')} onOpenNextPlan={() => setOverlay('plan-next')} />;

  return (
    <Frame tabs={<TabBar active={tab} onSelect={select} />}>
      {screen}
    </Frame>
  );
}

function Frame({ children, tabs }: { children: React.ReactNode; tabs?: React.ReactNode }) {
  const error = useError();
  return (
    <div className="mx-auto min-h-dvh max-w-[480px] px-[var(--space-page)] pb-28 pt-6">
      {error && (
        <div role="alert" className="mb-3 flex items-center gap-2 rounded-card bg-card p-3">
          <p className="m-0 flex-1 font-semibold">{strings.error.title}: {error}</p>
          <button type="button" onClick={dismissError} className="min-h-[var(--target-min)] rounded-pill border border-line bg-transparent px-4 font-semibold">
            {strings.error.dismiss}
          </button>
        </div>
      )}
      {children}
      {tabs}
    </div>
  );
}

export function App() {
  return (
    <WeekProvider>
      <Shell />
    </WeekProvider>
  );
}
