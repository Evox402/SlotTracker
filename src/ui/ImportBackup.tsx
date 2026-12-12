import { useRef, useState } from 'react';
import { importBackup } from '../app/commands';
import { run } from '../app/errors';
import { useWeek } from '../app/week-context';
import type { ImportError } from '../store/backup';
import { strings } from '../strings';

interface Props {
  label: string;
  className: string;
  onDone?: (message: string) => void;
}

/** Import button: confirms before replacing existing data, then picks a file; errors show inline and change nothing. */
export function ImportBackup({ label, className, onDone }: Props) {
  const { data } = useWeek();
  const hasData = data.settings.setupDone || data.categories.length > 0;
  const input = useRef<HTMLInputElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<ImportError | null>(null);

  const pick = () => {
    setConfirming(false);
    setError(null);
    input.current?.click();
  };

  const start = () => {
    if (!hasData) return pick();
    setError(null);
    setConfirming(true);
  };

  return (
    <>
      <button type="button" onClick={start} className={className}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        aria-label={strings.settings.importFile}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          void run(importBackup(file)).then((result) => {
            if (result?.ok) onDone?.(strings.settings.restored);
            else if (result) setError(result.error);
          });
        }}
      />
      {confirming && (
        <div role="alertdialog" aria-label={strings.settings.confirmWarning} className="col-span-2 flex flex-col gap-2">
          <p className="m-0 font-semibold">{strings.settings.confirmImport}</p>
          <div className="flex gap-2">
            <button type="button" onClick={pick} className="min-h-[var(--target-min)] flex-1 rounded-pill border-0 bg-ink font-bold text-bg">
              {strings.settings.replace}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-[var(--target-min)] flex-1 rounded-pill border border-line bg-transparent font-bold text-ink">
              {strings.settings.keep}
            </button>
          </div>
        </div>
      )}
      {error && (
        <div role="alert" className="col-span-2 text-ink">
          <p className="m-0 font-semibold">{strings.settings.importFailed(error.message)}</p>
          {error.detail && (
            <p className="m-0 mt-1 break-words text-[length:var(--font-size-small)] text-muted">{strings.settings.importDetail(error.detail)}</p>
          )}
        </div>
      )}
    </>
  );
}
