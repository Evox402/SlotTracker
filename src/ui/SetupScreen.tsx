import { useState } from 'react';
import { currentWeek, usePlan } from '../app/usePlan';
import { finishSetup } from '../app/useSettings';
import type { Category, Settings } from '../store/store';
import { strings } from '../strings';
import { CategoryManager } from './CategoryManager';
import { PlanScreen } from './PlanScreen';

export function SetupScreen({ categories, settings }: { categories: Category[]; settings: Settings }) {
  const [step, setStep] = useState<'categories' | 'plan'>('categories');
  const [error, setError] = useState<string>();
  const weekStart = currentWeek();
  const { loading, plan } = usePlan(weekStart);

  async function done() {
    try {
      await finishSetup();
    } catch {
      setError(strings.setup.nextFailed);
    }
  }

  if (step === 'plan') {
    // PlanScreen seeds its steppers once, so wait for the stored plan.
    if (loading) return null;
    return (
      <>
        <PlanScreen
          weekStart={weekStart}
          categories={categories}
          plan={plan}
          max={settings.maxPerCategory}
          step={strings.setup.step2}
          onBack={() => setStep('categories')}
          onSaved={() => void done()}
        />
        {error && <p role="alert">{error}</p>}
      </>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col gap-stack px-page pt-8 pb-6">
      <p className="text-small font-semibold text-muted">{strings.setup.step1}</p>
      <h1 className="text-title font-extrabold">{strings.setup.title}</h1>
      <p className="text-muted">{strings.setup.hint}</p>
      <CategoryManager categories={categories} />
      <button
        type="button"
        onClick={() => setStep('plan')}
        disabled={categories.length === 0}
        className="mt-auto min-h-primary rounded-pill bg-primary text-lg font-bold text-white disabled:opacity-50"
      >
        {strings.setup.next}
      </button>
    </main>
  );
}
