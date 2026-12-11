import { useEffect, useState } from 'react';
import { changeDefaultLength, changeMaxPerCategory, exportBackup } from '../app/commands';
import { run } from '../app/errors';
import { persistence } from '../app/persistence';
import { useWeek } from '../app/week-context';
import { LENGTH_STEP_MIN } from '../domain/types';
import { strings } from '../strings';
import { ImportBackup } from './ImportBackup';

const stepButton = 'size-11 rounded-full border border-line bg-transparent text-xl text-ink';

function StepperRow({ label, value, lessLabel, moreLabel, onLess, onMore }: {
  label: string;
  value: string;
  lessLabel: string;
  moreLabel: string;
  onLess: () => void;
  onMore: () => void;
}) {
  const id = `row-${label.replace(/\W+/g, '-')}`;
  return (
    <li className="flex items-center gap-2 border-b border-line py-2">
      <span id={id} className="flex-1">{label}</span>
      <button type="button" aria-label={lessLabel} onClick={onLess} className={stepButton}>−</button>
      <output aria-labelledby={id} className="min-w-16 text-center font-extrabold">{value}</output>
      <button type="button" aria-label={moreLabel} onClick={onMore} className={stepButton}>+</button>
    </li>
  );
}

export function SettingsScreen() {
  const { data } = useWeek();
  const [persistent, setPersistent] = useState<boolean | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  useEffect(() => {
    void persistence.then(setPersistent);
  }, []);
  const storage = persistent === null ? strings.settings.checking : persistent ? strings.settings.persistent : strings.settings.clearable;
  const { defaultLengthMin, maxPerCategory } = data.settings;

  return (
    <main className="flex flex-col gap-[var(--space-stack)]">
      <h1 className="m-0 text-[length:var(--font-size-screen)] font-extrabold">{strings.settings.title}</h1>
      <ul className="m-0 list-none rounded-card bg-card px-4 py-1">
        <StepperRow
          label={strings.settings.defaultLength}
          value={strings.settings.lengthValue(defaultLengthMin)}
          lessLabel={strings.settings.lengthLess}
          moreLabel={strings.settings.lengthMore}
          onLess={() => void run(changeDefaultLength(-LENGTH_STEP_MIN))}
          onMore={() => void run(changeDefaultLength(LENGTH_STEP_MIN))}
        />
        <StepperRow
          label={strings.settings.maxPerCategory}
          value={String(maxPerCategory)}
          lessLabel={strings.settings.maxLess}
          moreLabel={strings.settings.maxMore}
          onLess={() => void run(changeMaxPerCategory(-1))}
          onMore={() => void run(changeMaxPerCategory(1))}
        />
        <li className="flex items-center justify-between border-b border-line py-3.5">
          <span>{strings.settings.weekStarts}</span>
          <span className="font-semibold">{strings.settings.weekStartsValue}</span>
        </li>
        <li className="flex items-center justify-between border-b border-line py-3.5">
          <span>{strings.settings.theme}</span>
          <span className="font-semibold">{strings.settings.themeValue}</span>
        </li>
        <li className="py-3.5 font-semibold" data-testid="storage-status">{storage}</li>
      </ul>

      <section aria-label={strings.settings.backup} className="grid grid-cols-2 gap-3 rounded-card bg-card p-4">
        <h2 className="col-span-2 m-0 text-[length:var(--font-size-small)] font-bold uppercase tracking-wide text-muted">{strings.settings.backup}</h2>
        <p className="col-span-2 m-0 text-[length:var(--font-size-body)] text-muted">{strings.settings.backupHint}</p>
        <button
          type="button"
          onClick={() => void run(exportBackup())}
          className="min-h-[var(--target-min)] rounded-pill border-0 bg-ink px-4 py-3 font-bold text-bg"
        >
          {strings.settings.export}
        </button>
        <ImportBackup
          label={strings.settings.import}
          onDone={setStatus}
          className="min-h-[var(--target-min)] rounded-pill border border-ink bg-transparent px-4 py-3 font-bold text-ink"
        />
        {status && <p role="status" className="col-span-2 m-0 font-semibold">{status}</p>}
      </section>
    </main>
  );
}
