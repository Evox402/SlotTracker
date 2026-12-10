import { daysLeft, weekStartOf } from './week';
import type { Category, SlotRecord, WeekPlan } from './types';

export interface WeekTile {
  category: Category;
  open: number;
}

export interface WeekView {
  /** A plan exists and has at least one slot. */
  hasPlan: boolean;
  planned: number;
  done: number;
  left: number;
  daysLeft: number;
  /** Some slot of this week was started, so the plan can't change (ADR 0001). */
  locked: boolean;
  /** Categories with open slots, in category order. */
  tiles: WeekTile[];
}

export function weekView(input: {
  plan: WeekPlan | undefined;
  slots: SlotRecord[];
  categories: Category[];
  now: Date;
}): WeekView {
  const { plan, categories, now } = input;
  const slots = input.slots.filter((s) => s.weekStart === weekStartOf(now));
  const tiles: WeekTile[] = [];
  let planned = 0;
  let done = 0;
  for (const category of categories) {
    const total = (plan?.allocations[category.id] ?? 0) + (plan?.bonus[category.id] ?? 0);
    const own = slots.filter((s) => s.categoryId === category.id);
    const doneCount = own.filter((s) => s.status === 'done').length;
    const running = own.filter((s) => s.status === 'running').length;
    planned += total;
    done += doneCount;
    const open = total - doneCount - running;
    if (open > 0) tiles.push({ category, open });
  }
  return {
    hasPlan: planned > 0,
    planned,
    done,
    left: tiles.reduce((sum, t) => sum + t.open, 0),
    daysLeft: daysLeft(now),
    locked: slots.length > 0,
    tiles,
  };
}

/** Plan stepper: change by `delta`, clamped to 0..max. */
export function stepAllocation(current: number, delta: 1 | -1, max: number): number {
  return Math.min(max, Math.max(0, current + delta));
}
