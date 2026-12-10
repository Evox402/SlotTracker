import { dayIndex, daysLeft, weekStartOf } from './week';
import type { Category, SlotRecord, WeekPlan } from './types';

export interface WeekTile {
  category: Category;
  open: number;
}

export interface DoneChip {
  category: Category;
  done: number;
  total: number;
}

export interface WeekDay {
  state: 'past' | 'today' | 'future';
  /** Categories of the slots done on this day, in the order they were finished. */
  dots: Category[];
}

export type Check = { ok: true } | { ok: false; reason: string };

export const MIN_LENGTH_MIN = 15;
export const MAX_LENGTH_MIN = 240;
export const LENGTH_STEP_MIN = 15;

export const REASONS = {
  alreadyRunning: 'Another slot is already running',
  noneOpen: 'No open slots left in this category',
  hasOpenSlots: 'Has open slots this week — delete after this week',
};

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
  /** Categories with planned slots and none left (all done). */
  doneChips: DoneChip[];
  /** The running slot, whatever week it was started in. */
  running: SlotRecord | undefined;
  /** Monday to Sunday. */
  days: WeekDay[];
}

const runningOf = (slots: SlotRecord[]) => slots.find((s) => s.status === 'running');

function plannedFor(plan: WeekPlan | undefined, categoryId: string): number {
  return (plan?.allocations[categoryId] ?? 0) + (plan?.bonus[categoryId] ?? 0);
}

/** Open = planned + bonus − done − running (ADR 0001). `slots` are those of the plan's week. */
function openFor(plan: WeekPlan | undefined, slots: SlotRecord[], categoryId: string): number {
  const own = slots.filter((s) => s.categoryId === categoryId);
  const used = own.filter((s) => s.status === 'done' || s.status === 'running').length;
  return plannedFor(plan, categoryId) - used;
}

const thisWeek = (slots: SlotRecord[], now: Date) => slots.filter((s) => s.weekStart === weekStartOf(now));

export function canStart(input: {
  plan: WeekPlan | undefined;
  slots: SlotRecord[];
  categoryId: string;
  now: Date;
}): Check {
  if (runningOf(input.slots)) return { ok: false, reason: REASONS.alreadyRunning };
  if (openFor(input.plan, thisWeek(input.slots, input.now), input.categoryId) <= 0) {
    return { ok: false, reason: REASONS.noneOpen };
  }
  return { ok: true };
}

/** A category with open or running slots in the locked current week can't be deleted. */
export function canDeleteCategory(input: {
  plan: WeekPlan | undefined;
  slots: SlotRecord[];
  categoryId: string;
  now: Date;
}): Check {
  const slots = thisWeek(input.slots, input.now);
  // The category of a running slot is never deletable, whichever week the slot was started in.
  const running = input.slots.some((s) => s.status === 'running' && s.categoryId === input.categoryId);
  const locked = slots.length > 0;
  if (running || (locked && openFor(input.plan, slots, input.categoryId) > 0)) {
    return { ok: false, reason: REASONS.hasOpenSlots };
  }
  return { ok: true };
}

/** Remaining time from the timestamps only (ADR 0002). */
export function timerState(
  slot: Pick<SlotRecord, 'startedAt' | 'lengthMin'>,
  now: Date,
): { remainingSec: number; overtime: boolean; overtimeSec: number } {
  const endMs = new Date(slot.startedAt).getTime() + slot.lengthMin * 60_000;
  const diffMs = endMs - now.getTime();
  if (diffMs > 0) return { remainingSec: Math.ceil(diffMs / 1000), overtime: false, overtimeSec: 0 };
  return { remainingSec: 0, overtime: true, overtimeSec: Math.max(0, Math.floor(-diffMs / 1000)) };
}

export interface AlertState {
  /** The slot was seen with time left, so reaching zero now is a live event, not a reopen. */
  armed: boolean;
  fired: boolean;
}

/** Fire "time's up" once per slot, only if its end was reached while watching (ADR 0002). */
export function alertStep(
  state: AlertState,
  slot: Pick<SlotRecord, 'startedAt' | 'lengthMin'>,
  now: Date,
): { state: AlertState; fire: boolean } {
  if (!timerState(slot, now).overtime) return { state: { ...state, armed: true }, fire: false };
  const fire = state.armed && !state.fired;
  return { state: fire ? { ...state, fired: true } : state, fire };
}

/** Length change while running: by `deltaMin`, kept within 15..240. */
export function clampLength(current: number, deltaMin: number): number {
  return Math.min(MAX_LENGTH_MIN, Math.max(MIN_LENGTH_MIN, current + deltaMin));
}

export function weekView(input: {
  plan: WeekPlan | undefined;
  slots: SlotRecord[];
  categories: Category[];
  now: Date;
}): WeekView {
  const { plan, categories, now } = input;
  const slots = thisWeek(input.slots, now);
  const tiles: WeekTile[] = [];
  const doneChips: DoneChip[] = [];
  let planned = 0;
  let done = 0;
  for (const category of categories) {
    const total = plannedFor(plan, category.id);
    const own = slots.filter((s) => s.categoryId === category.id);
    const doneCount = own.filter((s) => s.status === 'done').length;
    planned += total;
    done += doneCount;
    const open = openFor(plan, slots, category.id);
    if (open > 0) tiles.push({ category, open });
    else if (total > 0 && !own.some((s) => s.status === 'running')) {
      doneChips.push({ category, done: doneCount, total });
    }
  }
  const today = dayIndex(now);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => ({
    state: i < today ? 'past' : i === today ? 'today' : 'future',
    dots: [],
  }));
  const finished = slots
    .filter((s): s is SlotRecord & { status: 'done' } => s.status === 'done')
    .sort((a, b) => a.endedAt.localeCompare(b.endedAt));
  for (const s of finished) {
    const category = categories.find((c) => c.id === s.categoryId);
    if (category) days[dayIndex(new Date(s.endedAt))].dots.push(category);
  }
  return {
    hasPlan: planned > 0,
    planned,
    done,
    left: tiles.reduce((sum, t) => sum + t.open, 0),
    daysLeft: daysLeft(now),
    locked: slots.length > 0,
    tiles,
    doneChips,
    running: runningOf(input.slots),
    days,
  };
}

/** Plan stepper: change by `delta`, clamped to 0..max. */
export function stepAllocation(current: number, delta: 1 | -1, max: number): number {
  return Math.min(max, Math.max(0, current + delta));
}
