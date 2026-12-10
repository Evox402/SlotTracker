import { useWeekView } from '../app/usePlan';
import { strings } from '../strings';
import { dotColor } from './colors';

const t = strings.week;

export function WeekScreen({ onPlan }: { onPlan: () => void }) {
  const view = useWeekView();
  if (!view) return null;

  return (
    <div className="flex flex-col gap-stack">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-title font-extrabold">{t.title}</h1>
        {view.hasPlan && !view.locked && (
          <button type="button" onClick={onPlan} className="min-h-target rounded-pill border border-line bg-card px-4 text-small font-bold">
            {t.editPlan}
          </button>
        )}
      </div>
      {view.hasPlan ? (
        <>
          <section className="flex flex-col gap-2 rounded-card bg-pace p-5 text-white">
            <p className="text-hero font-extrabold">
              {view.left === 0 ? t.allDone : t.left(view.left, view.daysLeft)}
            </p>
            <div className="h-2 overflow-hidden rounded-pill bg-[#2c3b55]">
              <div
                className="h-full rounded-pill bg-pace-bar"
                style={{ width: `${(view.done / view.planned) * 100}%` }}
              />
            </div>
            <p className="text-small text-[#c9d3e3]">{t.doneOf(view.done, view.planned)}</p>
          </section>
          <h2 className="font-extrabold">{t.whatNow}</h2>
          <ul aria-label={t.tilesLabel} className="flex flex-col gap-2">
            {view.tiles.map(({ category, open }) => (
              <li
                key={category.id}
                className={`flex flex-col gap-1 rounded-card p-5 text-white ${dotColor[category.color]}`}
              >
                <p className="text-tile font-extrabold">{category.name}</p>
                <p className="font-bold">{t.tileLeft(open)}</p>
                {category.items.length > 0 && <p className="text-small">{category.items.join(' · ')}</p>}
              </li>
            ))}
          </ul>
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
