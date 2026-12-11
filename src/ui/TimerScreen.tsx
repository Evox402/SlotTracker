import type { CSSProperties } from 'react';
import { adjustLength, cancelSlot, finishSlot } from '../app/commands';
import { run } from '../app/errors';
import { useWeek } from '../app/week-context';
import { timerState } from '../domain/rules';
import { LENGTH_STEP_MIN } from '../domain/types';
import { strings } from '../strings';
import { catColor, clockText } from './format';

const RING = 260;
const STROKE = 14;
const RADIUS = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * RADIUS;

export function TimerScreen({ onClose }: { onClose: () => void }) {
  const { view, now } = useWeek();
  const running = view.running;
  if (!running) return null;
  const { slot, category } = running;
  const { remainingSec, overtime } = timerState(slot, now);
  const fraction = overtime ? 0 : Math.min(1, remainingSec / (slot.lengthMin * 60));
  const color = catColor(category.color);

  const finish = async (action: (id: string) => Promise<void>) => {
    await run(action(slot.id));
    onClose();
  };

  return (
    <main className="flex flex-col items-center gap-[var(--space-stack)]">
      <header className="flex w-full items-center justify-between">
        <button type="button" onClick={onClose} className="min-h-[var(--target-min)] border-0 bg-transparent px-0 text-muted">
          {strings.timer.back}
        </button>
        <h1 style={{ '--cat': color } as CSSProperties} className="cat-text m-0 text-base font-extrabold">{category.name}</h1>
      </header>

      <div className="relative mt-2 grid place-items-center" style={{ width: RING, height: RING }}>
        <svg width={RING} height={RING} aria-hidden className="-rotate-90">
          <circle cx={RING / 2} cy={RING / 2} r={RADIUS} fill="none" stroke="var(--color-line)" strokeWidth={STROKE} />
          <circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            fill="none"
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - fraction)}
            style={{ visibility: fraction === 0 ? 'hidden' : 'visible' }}
          />
        </svg>
        <div className="absolute text-center">
          <p className="m-0 text-[length:var(--font-size-timer)] font-extrabold leading-none tabular-nums" data-testid="countdown">
            {overtime ? '+' : ''}{clockText(remainingSec)}
          </p>
          <p className="m-0 mt-2 text-muted">{overtime ? strings.timer.timesUp : strings.timer.left}</p>
        </div>
      </div>
      <div role="status" className="sr-only-live">{overtime ? strings.timer.timesUp : ''}</div>

      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label={strings.timer.lessLabel}
          onClick={() => void run(adjustLength(slot.id, slot.lengthMin, -LENGTH_STEP_MIN))}
          className="size-12 rounded-full border border-line bg-card font-bold"
        >
          {strings.timer.less}
        </button>
        <span className="font-extrabold">{strings.timer.minutes(slot.lengthMin)}</span>
        <button
          type="button"
          aria-label={strings.timer.moreLabel}
          onClick={() => void run(adjustLength(slot.id, slot.lengthMin, LENGTH_STEP_MIN))}
          className="size-12 rounded-full border border-line bg-card font-bold"
        >
          {strings.timer.more}
        </button>
      </div>

      {category.items.length > 0 && (
        <ul aria-label={strings.categories.itemsList} className="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
          {category.items.map((item, index) => (
            <li key={index} className="rounded-pill bg-card px-4 py-2.5 font-bold">{item}</li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => void finish(finishSlot)}
        className="min-h-16 w-full rounded-pill border-0 bg-ink text-xl font-extrabold text-bg"
      >
        {strings.timer.done}
      </button>
      <div className="flex w-full items-center justify-between">
        <button
          type="button"
          onClick={() => void finish(cancelSlot)}
          className="min-h-[var(--target-min)] border-0 bg-transparent px-0 text-muted underline"
        >
          {strings.timer.cancel}
        </button>
        <span className="text-[length:var(--font-size-small)] text-muted">{strings.timer.rings}</span>
      </div>
    </main>
  );
}
