import { useEffect, useRef, useState } from 'react';
import { canDeleteCategory, canStart, timerState, weekView, type WeekView } from '../domain/rules';
import type { SlotRecord } from '../domain/types';
import { timeUp } from './alert';
import { now } from './clock';
import { store } from './store';
import { useCategories } from './useCategories';
import { currentWeek } from './usePlan';
import { useLiveQuery } from './useLiveQuery';

/** Raised when a rule refuses a command; the message is shown to the user. */
export class RefusedError extends Error {}

async function loadWeekData() {
  const week = currentWeek();
  const [plan, slots, running] = await Promise.all([
    store.plans.get(week),
    store.slots.listForWeek(week),
    store.slots.running(),
  ]);
  return { plan, slots: running && !slots.some((s) => s.id === running.id) ? [...slots, running] : slots };
}

export const useWeekView = (): WeekView | undefined => {
  const categories = useCategories();
  const data = useLiveQuery(loadWeekData);
  if (!categories || !data) return undefined;
  return weekView({ ...data, categories, now: now() });
};

const loadRunning = async () => ({ slot: await store.slots.running() });

/** The running slot (or none); `loading` until the first read. */
export function useRunningSlot(): { loading: boolean; slot: SlotRecord | undefined } {
  const result = useLiveQuery(loadRunning);
  return { loading: !result, slot: result?.slot };
}

/** Current time; the component re-renders every second while `active`. */
export function useNow(active: boolean): Date {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now();
}

/** Fires `alert.timeUp` once per slot when its time runs out while the app is open. */
export function useTimeUpAlert(slot: SlotRecord | undefined): void {
  const current = useNow(!!slot);
  const seenRunning = useRef(new Set<string>());
  const fired = useRef(new Set<string>());
  useEffect(() => {
    if (!slot) return;
    const { overtime } = timerState(slot, current);
    if (!overtime) seenRunning.current.add(slot.id);
    else if (seenRunning.current.has(slot.id) && !fired.current.has(slot.id)) {
      fired.current.add(slot.id);
      timeUp();
    }
  }, [slot, current]);
}

async function weekData() {
  const [data, categories] = [await loadWeekData(), await store.categories.list()];
  return { ...data, categories };
}

export async function startSlot(categoryId: string): Promise<void> {
  const { plan, slots } = await weekData();
  const check = canStart({ plan, slots, categoryId, now: now() });
  if (!check.ok) throw new RefusedError(check.reason);
  const { defaultLengthMin } = await store.settings.get();
  await store.slots.start(categoryId, defaultLengthMin);
}

export const finishSlot = (id: string) => store.slots.finish(id);
export const cancelSlot = (id: string) => store.slots.cancel(id);
export const adjustSlotLength = (id: string, deltaMin: number) => store.slots.adjustLength(id, deltaMin);

export async function deleteCategory(id: string): Promise<void> {
  const { plan, slots } = await weekData();
  const check = canDeleteCategory({ plan, slots, categoryId: id, now: now() });
  if (!check.ok) throw new RefusedError(check.reason);
  await store.categories.remove(id);
}

