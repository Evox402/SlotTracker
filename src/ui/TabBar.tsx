import { strings } from '../strings';

export type Tab = 'week' | 'categories' | 'settings';
const TABS: Tab[] = ['week', 'categories', 'settings'];

export function TabBar({ active, onSelect }: { active: Tab; onSelect: (tab: Tab) => void }) {
  return (
    <nav aria-label={strings.nav} className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-[480px] bg-card pb-[env(safe-area-inset-bottom)]">
      {TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-current={tab === active ? 'page' : undefined}
          onClick={() => onSelect(tab)}
          className={`min-h-[var(--target-min)] flex-1 bg-transparent py-5 text-[length:var(--font-size-body)] ${
            tab === active ? 'font-extrabold text-ink' : 'font-semibold text-muted'
          }`}
        >
          {strings.tabs[tab]}
        </button>
      ))}
    </nav>
  );
}
