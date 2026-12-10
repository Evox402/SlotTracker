import { useState } from 'react';
import { primeAlert } from '../app/alert';
import { RefusedError, startSlot, useNow, useWeekView } from '../app/useSlots';
import { timerState, type WeekView } from '../domain/rules';
import type { Category, SlotRecord } from '../store/store';
import { strings } from '../strings';
import { colorVar, dotColor } from './colors';
import { mmss } from './format';

const t = strings.week;

function DayStrip({ days }: { days: WeekView['days'] }) {
  return (
    <ol aria-label={t.stripLabel} className="grid grid-cols-7 gap-1.5">
      {days.map((day, i) => (
        <li
          key={t.dayShort[i]}
          aria-label={t.dayLabel(t.dayNames[i], day.dots.length)}
          aria-current={day.state === 'today' ? 'date' : undefined}
          className={`flex min-h-14 flex-col items-center gap-1 rounded-xl py-2 text-small font-bold ${
            day.state === 'today'
              ? 'bg-pace text-white'
              : day.state === 'past'
                ? 'bg-card'
                : 'border border-dashed border-line text-muted'
          }`}
        >
          <span aria-hidden>{t.dayShort[i]}</span>
          <span aria-hidden className="flex flex-wrap justify-center gap-0.5">
            {day.dots.map((c, n) => (
              <span key={n} className={`size-2 rounded-full ${dotColor[c.color]}`} />
            ))}
          </span>
        </li>
      ))}
    </ol>
  );
}

function RunningBar({ slot, category, onOpen }: { slot: SlotRecord; category: Category | undefined; onOpen: () => void }) {
  const now = useNow(true);
  const { remainingSec, overtime, overtimeSec } = timerState(slot, now);
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ background: category ? colorVar[category.color] : undefined }}
      className="flex min-h-primary items-center justify-between gap-3 rounded-card px-5 text-lg font-extrabold text-white"
    >
      <span>
        {t.running(category?.name ?? '')}
      </span>
      <span className="tabular-nums">{overtime ? `+${mmss(overtimeSec)}` : mmss(remainingSec)}</span>
    </button>
  );
}

export function WeekScreen({
  categories,
  defaultLengthMin,
  onPlan,
  onOpenTimer,
}: {
  categories: Category[];
  defaultLengthMin: number;
  onPlan: () => void;
  onOpenTimer: () => void;
}) {
  const view = useWeekView();
  const [error, setError] = useState<string>();
  if (!view) return null;

  function start(categoryId: string) {
    setError(undefined);
    primeAlert();
    startSlot(categoryId).then(onOpenTimer, (e: unknown) =>
      setError(e instanceof RefusedError ? e.message : t.startFailed),
    );
  }

  const runningCategory = categories.find((c) => c.id === view.running?.categoryId);

  return (
    <div className="flex flex-col gap-stack">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-title font-extrabold">{t.title}</h1>
        {view.hasPlan && (
          <button type="button" onClick={onPlan} className="min-h-target rounded-pill border border-line bg-card px-4 text-small font-bold">
            {t.editPlan}
          </button>
        )}
      </div>
      {view.hasPlan ? (
        <>
          <section className="flex flex-col gap-2 rounded-card bg-pace p-5 text-white">
            <p className="text-hero font-extrabold">
              {t.left(view.left, view.daysLeft)}
            </p>
            <div className="h-2 overflow-hidden rounded-pill bg-pace-track">
              <div
                className="h-full rounded-pill bg-pace-bar"
                style={{ width: `${(view.done / view.planned) * 100}%` }}
              />
            </div>
            <p className="text-small text-pace-muted">{t.doneOf(view.done, view.planned)}</p>
          </section>
          <DayStrip days={view.days} />
          {error && (
            <p role="alert" className="font-semibold">
              {error}
            </p>
          )}
          {view.running ? (
            <RunningBar slot={view.running} category={runningCategory} onOpen={onOpenTimer} />
          ) : (
            view.tiles.length > 0 && (
              <>
                <h2 className="font-extrabold">{view.tiles.length === 1 ? t.onlyOne : t.whatNow}</h2>
                <ul aria-label={t.tilesLabel} className="flex flex-col gap-2">
                  {view.tiles.map(({ category, open }) => (
                    <li
                      key={category.id}
                      className={`relative flex flex-col gap-1 rounded-card p-5 text-white ${dotColor[category.color]}`}
                    >
                      {/* The button's ::after covers the whole tile, so the items stay outside its accessible name. */}
                      <button
                        type="button"
                        aria-label={t.tileName(category.name, open)}
                        aria-describedby={category.items.length > 0 ? `items-${category.id}` : undefined}
                        onClick={() => start(category.id)}
                        className="flex w-full items-baseline justify-between gap-2 text-left after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ink"
                      >
                        <span className="text-tile font-extrabold">{category.name}</span>{' '}
                        <span className="shrink-0 font-bold">{t.tileLeft(open)}</span>
                      </button>
                      {category.items.length > 0 && (
                        <p id={`items-${category.id}`} className="text-small">
                          {category.items.join(' · ')}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="text-small text-muted">{t.tapToStart(defaultLengthMin)}</p>
              </>
            )
          )}
          {view.doneChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-extrabold text-muted">{t.done}</h2>
              <ul aria-label={t.done} className="flex flex-wrap gap-2">
                {view.doneChips.map(({ category, done, total }) => (
                  <li key={category.id} className="flex items-center gap-2 rounded-pill bg-card px-3 py-2 text-small font-bold">
                    <span aria-hidden className={`size-2 rounded-full ${dotColor[category.color]}`} />
                    {t.chip(category.name, done, total)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <section className="flex flex-col gap-stack rounded-card border border-line bg-card p-5">
          <p className="text-hero font-extrabold">{t.noPlan}</p>
          <button
            type="button"
            onClick={onPlan}
            className="min-h-primary rounded-pill bg-primary text-lg font-bold text-white"
          >
            {t.planThisWeek}
          </button>
        </section>
      )}
    </div>
  );
}
