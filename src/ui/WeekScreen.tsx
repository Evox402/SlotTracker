import { useState } from 'react';
import { addBonus, startSlot } from '../app/commands';
import { run } from '../app/errors';
import { useWeek } from '../app/week-context';
import { timerState } from '../domain/rules';
import { dayIndex, isSunday, isoWeekNumber } from '../domain/week';
import { strings } from '../strings';
import { catColor, clockText, weekRange } from './format';

interface Props {
  onOpenTimer: () => void;
  onOpenPlan: () => void;
  onOpenNextPlan: () => void;
}

export function WeekScreen({ onOpenTimer, onOpenPlan, onOpenNextPlan }: Props) {
  const { data, view, now } = useWeek();
  const { pace } = view;
  const todayName = strings.week.dayNames[dayIndex(now)] ?? '';
  const timer = view.running && timerState(view.running.slot, now);

  return (
    <main className="flex flex-col gap-[var(--space-stack)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[length:var(--font-size-small)] font-semibold text-muted">
          {strings.week.weekLabel(isoWeekNumber(view.weekStart), weekRange(view.weekStart), todayName)}
        </p>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          {view.hasPlan && (
            <button type="button" onClick={onOpenPlan} className="min-h-[var(--target-min)] rounded-pill border-0 bg-card px-4 text-[length:var(--font-size-small)] font-bold">
              {view.locked ? strings.week.viewPlan : strings.week.editPlan}
            </button>
          )}
          {isSunday(now) && (
            <button type="button" onClick={onOpenNextPlan} className="min-h-[var(--target-min)] rounded-pill border-0 bg-card px-4 text-[length:var(--font-size-small)] font-bold">
              {strings.week.planNext}
            </button>
          )}
        </div>
      </div>

      {view.hasPlan ? (
        <section className="rounded-card bg-pace p-5 text-white" aria-label={strings.week.pace}>
          <p className="m-0 text-[length:var(--font-size-small)] font-semibold text-pace-sub">
            {view.complete ? strings.week.every : pace.status === 'tight' ? strings.week.tight : strings.week.onTrack}
          </p>
          <h1 className="mx-0 mb-3 mt-1 text-[length:var(--font-size-hero)] font-extrabold leading-tight">
            {view.complete ? strings.week.every : strings.week.left(pace.left, pace.daysLeft)}
          </h1>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={pace.total}
            aria-valuenow={pace.done}
            aria-label={strings.week.done(pace.done, pace.total)}
            className="h-2 overflow-hidden rounded-full bg-pace-track"
          >
            <div className="h-full rounded-full bg-pace-bar" style={{ width: `${(pace.done / pace.total) * 100}%` }} />
          </div>
          <p className="m-0 mt-2 text-[length:var(--font-size-small)] text-pace-sub">{strings.week.done(pace.done, pace.total)}</p>
        </section>
      ) : (
        <section className="flex flex-col gap-3 rounded-card bg-card p-5" aria-label={strings.week.pace}>
          <h1 className="m-0 text-[length:var(--font-size-hero)] font-extrabold">{strings.week.noPlan}</h1>
          <button type="button" onClick={onOpenPlan} className="min-h-16 rounded-pill border-0 bg-primary text-lg font-extrabold text-white">
            {strings.week.planThis}
          </button>
        </section>
      )}

      <ol aria-label={strings.week.daysStrip} className="m-0 grid list-none grid-cols-7 gap-1.5 p-0">
        {view.strip.map((day) => (
          <li
            key={day.dayIndex}
            aria-label={strings.week.dayLabel(strings.week.dayNames[day.dayIndex] ?? '', day.dots.length)}
            className={`flex min-h-14 flex-col items-center gap-1 rounded-xl pt-2 text-[length:var(--font-size-small)] font-bold ${
              day.isToday ? 'bg-pace text-white' : day.isPast ? 'bg-card text-muted' : 'border border-dashed border-line text-muted'
            }`}
          >
            <span aria-hidden>{strings.week.days[day.dayIndex]}</span>
            <span aria-hidden className="flex flex-wrap justify-center gap-0.5">
              {day.dots.map((color, i) => (
                <span key={i} style={{ background: catColor(color) }} className="size-2 rounded-full" />
              ))}
            </span>
          </li>
        ))}
      </ol>

      {view.running && timer ? (
        <button
          type="button"
          onClick={onOpenTimer}
          style={{ background: catColor(view.running.category.color) }}
          className="flex min-h-[72px] items-center justify-between rounded-card border-0 px-5 text-lg font-extrabold text-white"
        >
          <span>{strings.week.running(view.running.category.name)}</span>
          <span>{timer.overtime ? '+' : ''}{clockText(timer.remainingSec)}</span>
        </button>
      ) : (
        view.tiles.length > 0 && (
          <>
            <h2 className="m-0 mt-1 text-[length:var(--font-size-heading)] font-extrabold">
              {view.onlyOneLeft ? strings.week.onlyOne : strings.week.whatNow}
            </h2>
            {view.tiles.map(({ category, open }) => (
              <button
                key={category.id}
                type="button"
                aria-describedby={`items-${category.id}`}
                onClick={() => {
                  void run(startSlot(category.id)).then((result) => {
                    if (result?.ok) onOpenTimer();
                  });
                }}
                style={{ background: catColor(category.color) }}
                className="flex min-h-24 flex-col gap-2 rounded-card border-0 p-5 text-left text-white"
              >
                <span className="flex w-full items-baseline justify-between">
                  <span id={`name-${category.id}`} className="text-[length:var(--font-size-tile)] font-extrabold">{category.name}</span>
                  <span id={`left-${category.id}`} className="font-bold">{strings.week.leftCount(open)}</span>
                </span>
                {category.items.length > 0 && (
                  <span aria-hidden id={`items-${category.id}`} className="text-[length:var(--font-size-body)] opacity-95">{category.items.join(' · ')}</span>
                )}
                <span id={`start-${category.id}`} className="sr-only-live">{strings.week.startSlot}</span>
              </button>
            ))}
            <p className="m-0 text-center text-[length:var(--font-size-small)] text-muted">
              {strings.week.caption(data.settings.defaultLengthMin)}
            </p>
          </>
        )
      )}

      {view.complete && <BonusCard />}

      {view.chips.length > 0 && (
        <ul aria-label={strings.week.doneLabel} className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
          <li className="text-[length:var(--font-size-small)] font-bold text-muted">{strings.week.doneLabel}</li>
          {view.chips.map((row) => (
            <li key={row.category.id} className="flex items-center gap-2 rounded-pill bg-card px-3.5 py-2 text-[length:var(--font-size-small)] font-bold">
              <span aria-hidden style={{ background: catColor(row.category.color) }} className="size-2 rounded-full" />
              {strings.week.chipCount(row.category.name, row.done, row.planned)}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

function BonusCard() {
  const { data } = useWeek();
  const [picking, setPicking] = useState(false);
  const categories = data.categories.filter((c) => !c.archivedAt);
  return (
    <section aria-label={strings.week.complete} className="flex flex-col gap-3 rounded-card bg-card p-5">
      <h2 className="m-0 text-[length:var(--font-size-heading)] font-extrabold">{strings.week.complete}</h2>
      <p className="m-0 text-muted">{strings.week.completeHint}</p>
      {picking ? (
        <div role="group" aria-label={strings.week.bonusPick} className="flex flex-col gap-2">
          <p className="m-0 text-muted">{strings.week.bonusPick}</p>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-label={strings.week.bonusFor(c.name)}
              onClick={() => {
                void run(addBonus(c.id)).then(() => setPicking(false));
              }}
              style={{ background: catColor(c.color) }}
              className="min-h-[var(--target-min)] rounded-card border-0 px-4 text-left text-base font-extrabold text-white"
            >
              {c.name}
            </button>
          ))}
          <button type="button" onClick={() => setPicking(false)} className="min-h-[var(--target-min)] border-0 bg-transparent font-semibold text-muted">
            {strings.week.bonusCancel}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setPicking(true)} className="min-h-16 rounded-pill border-0 bg-ink text-lg font-extrabold text-bg">
          {strings.week.addBonus}
        </button>
      )}
    </section>
  );
}
