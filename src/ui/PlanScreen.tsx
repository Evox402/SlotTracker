import { useState } from 'react';
import { savePlan } from '../app/commands';
import { run } from '../app/errors';
import { usePlanData, type PlanData } from '../app/plan-data';
import { useWeek } from '../app/week-context';
import { canEditPlan, clampCount, planDraft } from '../domain/rules';
import { isoWeekNumber } from '../domain/week';
import type { WeekKey } from '../domain/types';
import { strings } from '../strings';
import { catColor, weekRange } from './format';

interface Props {
  /** Week to plan; defaults to the current one. */
  target?: WeekKey;
  onBack?: () => void;
  onSaved: () => void;
  stepLabel?: string;
}

export function PlanScreen(props: Props) {
  const { data, view } = useWeek();
  const target = props.target ?? view.weekStart;
  const planData = usePlanData(target, data.categories);
  if (planData) return <PlanForm {...props} target={target} planData={planData} />;
  return (
    <main className="flex flex-col gap-[var(--space-stack)]">
      <h1 className="m-0 text-[length:var(--font-size-screen)] font-extrabold">{strings.plan.title}</h1>
    </main>
  );
}

function PlanForm({ target, planData, onBack, onSaved, stepLabel }: Props & { target: WeekKey; planData: PlanData }) {
  const { data, view } = useWeek();
  const max = data.settings.maxPerCategory;
  const categories = data.categories.filter((c) => !c.archivedAt);
  const lastWeek = planDraft(planData.previous, data.categories, max);
  const [draft, setDraft] = useState<Record<string, number>>(() =>
    planData.current
      ? Object.fromEntries(categories.map((c) => [c.id, planData.current?.allocations[c.id] ?? 0]))
      : lastWeek,
  );
  const editable = target !== view.weekStart || canEditPlan(view).ok;
  const total = categories.reduce((sum, c) => sum + (draft[c.id] ?? 0), 0);
  const step = (id: string, delta: number) => setDraft((d) => ({ ...d, [id]: clampCount((d[id] ?? 0) + delta, max) }));

  return (
    <main className="flex flex-col gap-[var(--space-stack)]">
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-[var(--target-min)] self-start border-0 bg-transparent px-0 text-muted">
          {strings.plan.back}
        </button>
      )}
      <p className="m-0 text-[length:var(--font-size-small)] font-bold text-muted">
        {stepLabel ?? strings.week.planWeekLabel(isoWeekNumber(target), weekRange(target))}
      </p>
      <h1 className="m-0 text-[length:var(--font-size-screen)] font-extrabold">{strings.plan.title}</h1>
      {planData.recap && (
        <section aria-label={strings.plan.lastWeek} className="rounded-card bg-card p-4">
          <h2 className="m-0 text-[length:var(--font-size-small)] font-bold uppercase tracking-wide text-muted">{strings.plan.lastWeek}</h2>
          <p className="m-0 mt-1 text-[length:var(--font-size-body)]">{strings.plan.recap(planData.recap)}</p>
          {planData.recap.expired > 0 && (
            <p className="m-0 mt-1 text-[length:var(--font-size-small)] text-muted">{strings.plan.expired(planData.recap.expired)}</p>
          )}
        </section>
      )}
      {planData.recap && editable && (
        <button
          type="button"
          onClick={() => setDraft(lastWeek)}
          className="min-h-[var(--target-min)] rounded-pill border border-ink bg-transparent px-4 font-bold text-ink"
        >
          {strings.plan.sameAsLast}
        </button>
      )}
      <ul className="m-0 list-none rounded-card bg-card px-4 py-1">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
            <span aria-hidden style={{ background: catColor(c.color) }} className="size-3 shrink-0 rounded-full" />
            <span className="flex-1 text-base font-semibold">{c.name}</span>
            <button
              type="button"
              aria-label={strings.plan.less(c.name)}
              disabled={!editable}
              onClick={() => step(c.id, -1)}
              className="size-11 rounded-full border border-line bg-transparent text-xl"
            >
              −
            </button>
            <output aria-label={`${c.name}: ${draft[c.id] ?? 0}`} className="w-6 text-center text-lg font-extrabold">
              {draft[c.id] ?? 0}
            </output>
            <button
              type="button"
              aria-label={strings.plan.more(c.name)}
              disabled={!editable}
              onClick={() => step(c.id, 1)}
              className="size-11 rounded-full border border-line bg-transparent text-xl"
            >
              +
            </button>
          </li>
        ))}
      </ul>
      <p className="m-0 text-center text-[length:var(--font-size-small)] text-muted">{strings.plan.hint(max)}</p>
      {editable ? (
        <button
          type="button"
          onClick={async () => {
            const result = await run(savePlan(draft, target));
            if (result?.ok) onSaved();
          }}
          className="min-h-16 rounded-pill border-0 bg-primary text-lg font-extrabold text-white"
        >
          {strings.plan.save(total)}
        </button>
      ) : (
        <p className="m-0 min-h-16 content-center rounded-pill bg-card text-center text-lg font-extrabold text-muted">{strings.plan.locked}</p>
      )}
    </main>
  );
}
