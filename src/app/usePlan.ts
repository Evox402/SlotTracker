import { useCallback } from 'react';
import { weekStartOf, type WeekKey } from '../domain/week';
import type { WeekPlan } from '../store/store';
import { now } from './clock';
import { store } from './store';
import { useLiveQuery } from './useLiveQuery';

export const currentWeek = (): WeekKey => weekStartOf(now());

/** Stored plan of a week (none yet: `plan` is undefined). */
export function usePlan(weekStart: WeekKey): { loading: boolean; plan: WeekPlan | undefined } {
  const query = useCallback(async () => ({ plan: await store.plans.get(weekStart) }), [weekStart]);
  const result = useLiveQuery(query);
  return { loading: !result, plan: result?.plan };
}

/** Replaces the plan of a week. */
export function savePlan(weekStart: WeekKey, allocations: Record<string, number>): Promise<void> {
  return store.plans.put({ weekStart, allocations, bonus: {} });
}
