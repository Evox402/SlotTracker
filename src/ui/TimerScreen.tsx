import { useState } from 'react';
import { adjustSlotLength, cancelSlot, finishSlot, useNow } from '../app/useSlots';
import { LENGTH_STEP_MIN, MAX_LENGTH_MIN, MIN_LENGTH_MIN, timerState } from '../domain/rules';
import type { Category, SlotRecord } from '../store/store';
import { strings } from '../strings';
import { colorVar } from './colors';
import { mmss } from './format';

const t = strings.timer;
const R = 120;
const CIRCUMFERENCE = 2 * Math.PI * R;

export function TimerScreen({
  slot,
  category,
  onBack,
}: {
  slot: SlotRecord;
  category: Category | undefined;
  onBack: () => void;
}) {
  const now = useNow(true);
  const [error, setError] = useState<string>();
  const { remainingSec, overtime, overtimeSec } = timerState(slot, now);
  const fraction = overtime ? 0 : remainingSec / (slot.lengthMin * 60);
  const color = category ? colorVar[category.color] : 'var(--color-ink)';

  function run(action: Promise<unknown>, after?: () => void) {
    setError(undefined);
    action.then(after, () => setError(t.failed));
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col items-center gap-stack px-page pt-8 pb-6">
      <div className="flex w-full items-center justify-between">
        <button type="button" onClick={onBack} className="min-h-target font-semibold">
          {t.back}
        </button>
        <h1 className="rounded-pill px-4 py-1 font-extrabold text-white" style={{ background: color }}>
          {category?.name}
        </h1>
      </div>
      <div className="relative size-[260px]">
        <svg viewBox="0 0 260 260" className="size-full -rotate-90" aria-hidden>
          <circle cx="130" cy="130" r={R} fill="none" strokeWidth="14" stroke="var(--color-line)" />
          <circle
            cx="130"
            cy="130"
            r={R}
            fill="none"
            strokeWidth="14"
            strokeLinecap="round"
            stroke={color}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
            style={{ display: fraction === 0 ? 'none' : undefined }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p
            className="text-[56px] leading-none font-extrabold tabular-nums"
          >
            {overtime ? `+${mmss(overtimeSec)}` : mmss(remainingSec)}
          </p>
          <p className="text-muted">{overtime ? t.timeUp : t.left}</p>
        </div>
      </div>
      <p role="status" className="sr-only">
        {overtime ? t.timeUpAnnounce : ''}
      </p>
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label={t.less}
          disabled={slot.lengthMin <= MIN_LENGTH_MIN}
          onClick={() => run(adjustSlotLength(slot.id, -LENGTH_STEP_MIN))}
          className="size-target rounded-full border border-line bg-card font-bold disabled:opacity-40"
        >
          <span aria-hidden>−15</span>
        </button>
        <p className="font-bold">{t.minutes(slot.lengthMin)}</p>
        <button
          type="button"
          aria-label={t.more}
          disabled={slot.lengthMin >= MAX_LENGTH_MIN}
          onClick={() => run(adjustSlotLength(slot.id, LENGTH_STEP_MIN))}
          className="size-target rounded-full border border-line bg-card font-bold disabled:opacity-40"
        >
          <span aria-hidden>+15</span>
        </button>
      </div>
      {category && category.items.length > 0 && (
        <ul aria-label={t.items} className="flex flex-wrap justify-center gap-2">
          {category.items.map((item, i) => (
            <li key={`${i}-${item}`} className="rounded-pill bg-card px-4 py-2 font-semibold">
              {item}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="font-semibold">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={() => run(finishSlot(slot.id), onBack)}
        className="min-h-primary w-full rounded-pill bg-ink text-lg font-bold text-bg"
      >
        {t.done}
      </button>
      <div className="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => run(cancelSlot(slot.id), onBack)}
          className="min-h-target text-muted underline"
        >
          {t.cancel}
        </button>
        <p className="text-small text-muted">{t.rings}</p>
      </div>
    </main>
  );
}
