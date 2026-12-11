import { daysLeft, dayIndex, dayIndexInWeek, weekStartOf } from './week';
import { COLOR_KEYS, MAX_CATEGORIES, MAX_LENGTH_MIN, MAX_MAX_PER_CATEGORY, MIN_LENGTH_MIN, MIN_MAX_PER_CATEGORY, MAX_ITEMS, type Category, type ColorKey, Settings, SlotRecord, WeekKey, WeekPlan } from './types';

export type Ok = { ok: true };
export type Refusal<R extends string> = { ok: false; reason: R };

export interface CategoryRow {
  category: Category;
  planned: number;
  done: number;
  open: number;
}

export interface StripDay {
  dayIndex: number;
  isToday: boolean;
  isPast: boolean;
  dots: ColorKey[];
}

export interface WeekView {
  weekStart: WeekKey;
  hasPlan: boolean;
  locked: boolean;
  running: { slot: SlotRecord; category: Category } | null;
  tiles: CategoryRow[];
  chips: CategoryRow[];
  pace: { left: number; total: number; done: number; daysLeft: number; status: 'on-track' | 'tight' };
  strip: StripDay[];
  onlyOneLeft: boolean;
  complete: boolean;
}

export interface WeekViewInput {
  plan: WeekPlan | undefined;
  slots: SlotRecord[];
  categories: Category[];
  now: Date;
  settings: Settings;
}

export function weekView({ plan, slots, categories, now }: WeekViewInput): WeekView {
  const weekStart = weekStartOf(now);
  const active = categories.filter((c) => !c.archivedAt).sort((a, b) => a.order - b.order);
  const weekSlots = slots.filter((s) => s.weekStart === weekStart);
  const runningSlot = slots.find((s) => s.status === 'running');

  const rows: CategoryRow[] = active.map((category) => {
    const planned = (plan?.allocations[category.id] ?? 0) + (plan?.bonus[category.id] ?? 0);
    const mine = weekSlots.filter((s) => s.categoryId === category.id);
    const doneCount = mine.filter((s) => s.status === 'done').length;
    const runningCount = mine.filter((s) => s.status === 'running').length;
    return { category, planned, done: doneCount, open: Math.max(0, planned - doneCount - runningCount) };
  });

  const total = rows.reduce((sum, r) => sum + r.planned, 0);
  const done = rows.reduce((sum, r) => sum + r.done, 0);
  const left = rows.reduce((sum, r) => sum + r.open, 0);
  const tiles = rows.filter((r) => r.open > 0);
  const runningCategory = runningSlot && categories.find((c) => c.id === runningSlot.categoryId);
  const today = dayIndex(now);

  const strip: StripDay[] = Array.from({ length: 7 }, (_, i) => ({
    dayIndex: i,
    isToday: i === today,
    isPast: i < today,
    dots: weekSlots
      .filter((s): s is Extract<SlotRecord, { status: 'done' }> => s.status === 'done' && dayIndexInWeek(s.endedAt, weekStart) === i)
      .sort((a, b) => a.endedAt.localeCompare(b.endedAt))
      .flatMap((s) => categories.find((c) => c.id === s.categoryId)?.color ?? []),
  }));

  return {
    weekStart,
    hasPlan: total > 0,
    locked: weekSlots.length > 0,
    running: runningSlot && runningCategory ? { slot: runningSlot, category: runningCategory } : null,
    tiles,
    chips: rows.filter((r) => r.planned > 0 && r.done > 0),
    pace: { left, total, done, daysLeft: daysLeft(now), status: left > daysLeft(now) ? 'tight' : 'on-track' },
    strip,
    onlyOneLeft: tiles.length === 1,
    complete: total > 0 && left === 0 && !runningSlot,
  };
}

export function canStart(view: WeekView, categoryId: string): Ok | Refusal<'running' | 'none-open'> {
  if (view.running) return { ok: false, reason: 'running' };
  const open = view.tiles.find((t) => t.category.id === categoryId)?.open ?? 0;
  return open > 0 ? { ok: true } : { ok: false, reason: 'none-open' };
}

export function canEditPlan(view: WeekView): Ok | Refusal<'locked'> {
  return view.locked ? { ok: false, reason: 'locked' } : { ok: true };
}

export function canDeleteCategory(view: WeekView, categoryId: string): Ok | Refusal<'open-slots'> {
  const open = view.tiles.find((t) => t.category.id === categoryId)?.open ?? 0;
  const isRunning = view.running?.category.id === categoryId;
  return view.locked && (open > 0 || isRunning) ? { ok: false, reason: 'open-slots' } : { ok: true };
}

export function clampCount(count: number, max: number): number {
  return Math.min(max, Math.max(0, count));
}

/** Signed remaining seconds (negative in overtime). Overtime starts at exactly zero. */
export function timerState(slot: SlotRecord, now: Date): { remainingSec: number; overtime: boolean } {
  const endMs = new Date(slot.startedAt).getTime() + slot.lengthMin * 60_000;
  const remainingSec = Math.ceil((endMs - now.getTime()) / 1000) || 0;
  return { remainingSec, overtime: remainingSec <= 0 };
}

const activeOf = (categories: Category[]) => categories.filter((c) => !c.archivedAt);

export function canAddCategory(categories: Category[]): Ok | Refusal<'max-categories'> {
  return activeOf(categories).length >= MAX_CATEGORIES ? { ok: false, reason: 'max-categories' } : { ok: true };
}

export function availableColors(categories: Category[]): ColorKey[] {
  const used = new Set(activeOf(categories).map((c) => c.color));
  return COLOR_KEYS.filter((c) => !used.has(c));
}

export function canAddItem(category: Category): Ok | Refusal<'max-items'> {
  return category.items.length >= MAX_ITEMS ? { ok: false, reason: 'max-items' } : { ok: true };
}

export function adjustedLength(currentMin: number, deltaMin: number): number {
  return Math.min(MAX_LENGTH_MIN, Math.max(MIN_LENGTH_MIN, currentMin + deltaMin));
}

export function canAddBonus(view: WeekView): Ok | Refusal<'not-complete'> {
  return view.complete ? { ok: true } : { ok: false, reason: 'not-complete' };
}

export interface RecapRow {
  category: Category;
  done: number;
  planned: number;
}

export interface Recap {
  weekStart: WeekKey;
  done: number;
  planned: number;
  /** Planned slots that were never done. Derived, never stored (ADR 0001). */
  expired: number;
  rows: RecapRow[];
}

/** Done against planned for a finished week. A slot counts for the week it was started in, however late it ended. */
export function recap(plan: WeekPlan, slots: SlotRecord[], categories: Category[]): Recap {
  const mine = slots.filter((s) => s.weekStart === plan.weekStart && s.status === 'done');
  const rows = [...categories]
    .sort((a, b) => a.order - b.order)
    .map((category) => ({
      category,
      planned: (plan.allocations[category.id] ?? 0) + (plan.bonus[category.id] ?? 0),
      done: mine.filter((s) => s.categoryId === category.id).length,
    }))
    .filter((r) => r.planned > 0 || r.done > 0);
  const planned = rows.reduce((sum, r) => sum + r.planned, 0);
  const done = rows.reduce((sum, r) => sum + r.done, 0);
  return { weekStart: plan.weekStart, done, planned, expired: Math.max(0, planned - done), rows };
}

/** Steppers for a new plan: last week's allocations for the active categories, clamped to `max`. */
export function planDraft(previous: WeekPlan | undefined, categories: Category[], max: number): Record<string, number> {
  return Object.fromEntries(activeOf(categories).map((c) => [c.id, clampCount(previous?.allocations[c.id] ?? 0, max)]));
}

export function adjustedMax(current: number, delta: number): number {
  return Math.min(MAX_MAX_PER_CATEGORY, Math.max(MIN_MAX_PER_CATEGORY, current + delta));
}
