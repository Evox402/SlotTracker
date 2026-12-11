import { useLiveQuery } from 'dexie-react-hooks';
import { recap, type Recap } from '../domain/rules';
import { prevWeek } from '../domain/week';
import type { Category, WeekKey, WeekPlan } from '../domain/types';
import { store } from './store';

export interface PlanData {
  current: WeekPlan | undefined;
  previous: WeekPlan | undefined;
  recap: Recap | undefined;
}

/** What the Plan screen needs for `target`: its saved plan and the recap of the week before it (if that week was planned). */
export function usePlanData(target: WeekKey, categories: Category[]): PlanData | undefined {
  return useLiveQuery(async () => {
    const before = prevWeek(target);
    const [current, previous, slots] = await Promise.all([store.plans.get(target), store.plans.get(before), store.slots.listForWeek(before)]);
    return { current, previous, recap: previous && Object.values(previous.allocations).some((n) => n > 0) ? recap(previous, slots, categories) : undefined };
  }, [target, categories]);
}
