import { useCallback } from 'react';
import { weekStartOf, type WeekKey } from '../domain/week';
import { weekView, type WeekView } from '../domain/rules';
import type { WeekPlan } from '../store/store';
import { now } from './clock';
import { store } from './store';
import { useCategories } from './useCategories';
import { useLiveQuery } from './useLiveQuery';

export const currentWeek = (): WeekKey => weekStartOf(now());

/** Stored plan of a week (none yet: `plan` is undefined). */
export function usePlan(weekStart: WeekKey): { loading: boolean; plan: WeekPlan | undefined } {
  const query = useCallback(async () => ({ plan: await store.plans.get(weekStart) }), [weekStart]);
  const result = useLiveQuery(query);
  return { loading: !result, plan: result?.plan };
}

/** Replaces the plan of a week. Only active categories get an allocation. */
export function savePlan(weekStart: WeekKey, allocations: Record<string, number>): Promise<void> {
  return store.plans.put({ weekStart, allocations, bonus: {} });
}

export function useWeekView(): WeekView | undefined {
  const categories = useCategories();
  const { loading, plan } = usePlan(currentWeek());
  if (!categories || loading) return undefined;
  // Slots arrive with #3; until then no slot exists.
  return weekView({ plan, slots: [], categories, now: now() });
}
