import { useState } from 'react';
import { completeSetup } from '../app/commands';
import { run } from '../app/errors';
import { useWeek } from '../app/week-context';
import { strings } from '../strings';
import { CategoryList } from './CategoryList';
import { ImportBackup } from './ImportBackup';
import { PlanScreen } from './PlanScreen';

export function SetupScreen() {
  const { data } = useWeek();
  const [step, setStep] = useState<1 | 2>(1);
  const hasCategory = data.categories.some((c) => !c.archivedAt);

  if (step === 2) return <PlanScreen stepLabel={strings.setup.stepTwo} onSaved={() => void run(completeSetup())} />;

  return (
    <main className="flex flex-col gap-[var(--space-stack)]">
      <p className="m-0 text-[length:var(--font-size-small)] font-bold text-muted">{strings.setup.stepOne}</p>
      <h1 className="m-0 text-[length:var(--font-size-screen)] font-extrabold">{strings.setup.title}</h1>
      <p className="m-0 text-muted">{strings.setup.hint}</p>
      <CategoryList />
      <button
        type="button"
        disabled={!hasCategory}
        onClick={() => setStep(2)}
        className="sticky bottom-4 min-h-16 rounded-pill border-0 bg-primary text-lg font-extrabold text-white"
      >
        {strings.setup.next}
      </button>
      <div className="flex flex-col items-center">
        <ImportBackup label={strings.settings.restore} className="min-h-[var(--target-min)] border-0 bg-transparent px-4 font-semibold text-muted underline" />
      </div>
    </main>
  );
}
