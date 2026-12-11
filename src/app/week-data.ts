import { weekView, type WeekView } from '../domain/rules';
import { weekStartOf } from '../domain/week';
import type { Category, Settings, SlotRecord, WeekPlan } from '../domain/types';
import { store } from './store';

export interface WeekData {
  settings: Settings;
  categories: Category[];
  plan: WeekPlan | undefined;
  slots: SlotRecord[];
}

export async function loadWeekData(now: Date): Promise<WeekData> {
  const weekStart = weekStartOf(now);
  const [settings, categories, plan, weekSlots, running] = await Promise.all([
    store.settings.get(),
    store.categories.list(),
    store.plans.get(weekStart),
    store.slots.listForWeek(weekStart),
    store.slots.running(),
  ]);
  const slots = running && !weekSlots.some((s) => s.id === running.id) ? [...weekSlots, running] : weekSlots;
  return { settings, categories, plan, slots };
}

export const viewOf = (data: WeekData, now: Date): WeekView =>
  weekView({ plan: data.plan, slots: data.slots, categories: data.categories, now, settings: data.settings });
