import { useState } from 'react';
import { savePlan } from '../app/usePlan';
import { stepAllocation } from '../domain/rules';
import { weekRange, type WeekKey } from '../domain/week';
import type { Category, WeekPlan } from '../store/store';
import { strings } from '../strings';
import { dotColor } from './colors';

const t = strings.plan;

function weekLabel(key: WeekKey): string {
  const { start, end } = weekRange(key);
  const fmt = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export function PlanScreen({
  weekStart,
  categories,
  plan,
  max,
  locked = false,
  step,
  onBack,
  onSaved,
}: {
  weekStart: WeekKey;
  categories: Category[];
  plan: WeekPlan | undefined;
  max: number;
  /** A slot of this week was started: read-only (ADR 0001). */
  locked?: boolean;
  step?: string;
  onBack: () => void;
  onSaved: () => void;
}) {
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(categories.map((c) => [c.id, Math.min(max, plan?.allocations[c.id] ?? 0)])),
  );
  const [error, setError] = useState<string>();
  const total = categories.reduce((sum, c) => sum + (counts[c.id] ?? 0), 0);

  async function save() {
    try {
      const allocations = Object.fromEntries(categories.map((c) => [c.id, counts[c.id] ?? 0]));
      await savePlan(weekStart, allocations);
      onSaved();
    } catch {
      setError(t.saveFailed);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col gap-stack px-page pt-8 pb-6">
      <div>
        <button type="button" onClick={onBack} className="min-h-target font-semibold">
          {t.back}
        </button>
      </div>
      {step && <p className="text-small font-semibold text-muted">{step}</p>}
      <p className="text-small text-muted">{weekLabel(weekStart)}</p>
      <h1 className="text-title font-extrabold">{t.title}</h1>
      <ul aria-label={t.rows} className="flex flex-col rounded-card border border-line bg-card">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3 border-b border-line px-4 py-2 last:border-b-0">
            <span aria-hidden className={`size-3 shrink-0 rounded-full ${dotColor[c.color]}`} />
            <span className="min-w-0 flex-1 break-words font-bold">{c.name}</span>
            <button
              type="button"
              aria-label={t.less(c.name)}
              disabled={locked}
              onClick={() => setCounts({ ...counts, [c.id]: stepAllocation(counts[c.id] ?? 0, -1, max) })}
              className="size-target rounded-full border border-line text-lg font-bold disabled:opacity-40"
            >
              <span aria-hidden>−</span>
            </button>
            <output aria-label={t.count(c.name)} className="w-6 text-center font-extrabold">
              {counts[c.id] ?? 0}
            </output>
            <button
              type="button"
              aria-label={t.more(c.name)}
              disabled={locked}
              onClick={() => setCounts({ ...counts, [c.id]: stepAllocation(counts[c.id] ?? 0, 1, max) })}
              className="size-target rounded-full border border-line text-lg font-bold disabled:opacity-40"
            >
              <span aria-hidden>+</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-small text-muted">{locked ? t.lockedHint : t.hint(max)}</p>
      {error && (
        <p role="alert" className="font-semibold">
          {error}
        </p>
      )}
      {locked ? (
        <p className="mt-auto flex min-h-primary items-center justify-center rounded-pill border border-line bg-card text-lg font-bold">
          {t.locked}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => void save()}
          className="mt-auto min-h-primary rounded-pill bg-primary text-lg font-bold text-white"
        >
          {t.save(total)}
        </button>
      )}
    </main>
  );
}
