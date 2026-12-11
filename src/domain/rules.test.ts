import { describe, expect, it } from 'vitest';
import { adjustedLength, adjustedMax, availableColors, canAddBonus, canAddCategory, canAddItem, canDeleteCategory, canEditPlan, canStart, clampCount, planDraft, recap, timerState, weekView } from './rules';
import { DEFAULT_SETTINGS, type Category, type SlotRecord, type WeekPlan } from './types';

const THURSDAY = new Date(2026, 11, 10, 12, 0);
const WEEK = '2026-12-07';

const games: Category = { id: 'g', name: 'Games', color: 'blue', items: ['Forza'], order: 0 };
const project: Category = { id: 'p', name: 'Project', color: 'green', items: [], order: 1 };
const reading: Category = { id: 'r', name: 'Reading', color: 'amber', items: [], order: 2 };
const categories = [games, project, reading];
const plan: WeekPlan = { weekStart: WEEK, allocations: { g: 2, p: 1, r: 2 }, bonus: {} };

let n = 0;
const done = (categoryId: string, endedAt: Date): SlotRecord => ({
  id: `s${++n}`, categoryId, weekStart: WEEK, startedAt: new Date(endedAt.getTime() - 3_600_000).toISOString(),
  lengthMin: 60, status: 'done', endedAt: endedAt.toISOString(),
});
const cancelled = (categoryId: string): SlotRecord => ({
  id: `s${++n}`, categoryId, weekStart: WEEK, startedAt: new Date(2026, 11, 8, 9).toISOString(),
  lengthMin: 60, status: 'cancelled', endedAt: new Date(2026, 11, 8, 9, 5).toISOString(),
});
const running = (categoryId: string, startedAt = THURSDAY): SlotRecord => ({
  id: `s${++n}`, categoryId, weekStart: WEEK, startedAt: startedAt.toISOString(), lengthMin: 60, status: 'running',
});

const view = (slots: SlotRecord[], p: WeekPlan | null = plan, cats = categories) =>
  weekView({ plan: p ?? undefined, slots, categories: cats, now: THURSDAY, settings: DEFAULT_SETTINGS });

describe('weekView', () => {
  it('shows pace "5 slots left, 4 days to go" for a fresh plan of 2/1/2 on a Thursday', () => {
    const v = view([]);
    expect(v.hasPlan).toBe(true);
    expect(v.pace).toEqual({ left: 5, total: 5, done: 0, daysLeft: 4, status: 'tight' });
    expect(v.tiles.map((t) => [t.category.name, t.open])).toEqual([['Games', 2], ['Project', 1], ['Reading', 2]]);
    expect(v.locked).toBe(false);
  });

  it('counts done slots: Games done Wed and Reading done Mon leave 3 of 5', () => {
    const v = view([done('g', new Date(2026, 11, 9, 18)), done('r', new Date(2026, 11, 7, 20))]);
    expect(v.pace).toEqual({ left: 3, total: 5, done: 2, daysLeft: 4, status: 'on-track' });
    expect(v.chips.map((c) => `${c.category.name} ${c.done}/${c.planned}`)).toEqual(['Games 1/2', 'Reading 1/2']);
    expect(v.strip[0]?.dots).toEqual(['amber']);
    expect(v.strip[2]?.dots).toEqual(['blue']);
    expect(v.strip[3]).toMatchObject({ isToday: true, dots: [] });
  });

  it('removes a category from the tiles once all its slots are done', () => {
    const v = view([done('p', new Date(2026, 11, 8, 10))]);
    expect(v.tiles.map((t) => t.category.name)).toEqual(['Games', 'Reading']);
    expect(v.chips.map((c) => `${c.category.name} ${c.done}/${c.planned}`)).toEqual(['Project 1/1']);
  });

  it('gives a running slot back as running, not open, and a cancelled slot back as open', () => {
    const v = view([running('g'), cancelled('p')]);
    expect(v.running?.category.name).toBe('Games');
    expect(v.tiles.find((t) => t.category.id === 'g')?.open).toBe(1);
    expect(v.tiles.find((t) => t.category.id === 'p')?.open).toBe(1);
    expect(v.pace.left).toBe(4);
    expect(v.pace.done).toBe(0);
  });

  it('flags only-one-left when exactly one category has open slots', () => {
    const v = view([done('g', new Date(2026, 11, 8)), done('g', new Date(2026, 11, 8, 15)), done('p', new Date(2026, 11, 9))]);
    expect(v.tiles.map((t) => t.category.name)).toEqual(['Reading']);
    expect(v.onlyOneLeft).toBe(true);
  });

  it('has no plan when none is saved or the plan holds zero slots', () => {
    expect(view([], null).hasPlan).toBe(false);
    expect(view([], { weekStart: WEEK, allocations: { g: 0 }, bonus: {} }).hasPlan).toBe(false);
  });

  it('ignores archived categories', () => {
    const v = view([], plan, [games, { ...project, archivedAt: '2026-12-08T00:00:00Z' }, reading]);
    expect(v.pace.total).toBe(4);
  });

  it('is locked once any slot of the week exists, even a cancelled one', () => {
    expect(view([cancelled('g')]).locked).toBe(true);
  });

  it('adds bonus slots to the open count', () => {
    const v = view([], { ...plan, bonus: { p: 1 } });
    expect(v.tiles.find((t) => t.category.id === 'p')?.open).toBe(2);
  });
});

describe('canStart', () => {
  it('allows starting a category with open slots', () => {
    expect(canStart(view([]), 'g')).toEqual({ ok: true });
  });
  it('refuses while another slot runs', () => {
    expect(canStart(view([running('g')]), 'p')).toEqual({ ok: false, reason: 'running' });
  });
  it('refuses a category with no open slots', () => {
    expect(canStart(view([done('p', new Date(2026, 11, 8))]), 'p')).toEqual({ ok: false, reason: 'none-open' });
  });
});

describe('canEditPlan', () => {
  it('allows editing before any slot starts and refuses afterwards', () => {
    expect(canEditPlan(view([]))).toEqual({ ok: true });
    expect(canEditPlan(view([cancelled('g')]))).toEqual({ ok: false, reason: 'locked' });
  });
});

describe('canDeleteCategory', () => {
  it('refuses a category with open slots in a locked week', () => {
    expect(canDeleteCategory(view([cancelled('g')]), 'g')).toEqual({ ok: false, reason: 'open-slots' });
  });
  it('refuses a category whose last slot is running', () => {
    const v = view([running('p')]);
    expect(canDeleteCategory(v, 'p')).toEqual({ ok: false, reason: 'open-slots' });
  });
  it('allows it when the week is not locked', () => {
    expect(canDeleteCategory(view([]), 'g')).toEqual({ ok: true });
  });
  it('allows it in a locked week when the category has nothing open', () => {
    const v = view([done('p', new Date(2026, 11, 8))]);
    expect(canDeleteCategory(v, 'p')).toEqual({ ok: true });
  });
});

describe('clampCount', () => {
  it('keeps counts between 0 and the max', () => {
    expect(clampCount(4, 3)).toBe(3);
    expect(clampCount(-1, 3)).toBe(0);
    expect(clampCount(2, 3)).toBe(2);
  });
});

describe('timerState', () => {
  const start = new Date(2026, 11, 10, 10, 0, 0);
  const slot = running('g', start);
  it('counts down from the full length', () => {
    expect(timerState(slot, start)).toEqual({ remainingSec: 3600, overtime: false });
    expect(timerState(slot, new Date(2026, 11, 10, 10, 59, 59))).toEqual({ remainingSec: 1, overtime: false });
  });
  it('is overtime from exactly zero', () => {
    expect(timerState(slot, new Date(2026, 11, 10, 11, 0, 0))).toEqual({ remainingSec: 0, overtime: true });
    expect(timerState(slot, new Date(2026, 11, 10, 11, 2, 13))).toEqual({ remainingSec: -133, overtime: true });
  });
  it('follows a changed length', () => {
    expect(timerState({ ...slot, lengthMin: 75 }, new Date(2026, 11, 10, 11, 0, 0)).remainingSec).toBe(900);
  });
});

describe('category limits', () => {
  const six = (['blue', 'green', 'amber', 'red', 'purple', 'teal'] as const).map((color, i) => ({
    id: `c${i}`, name: color, color, items: [], order: i,
  }));
  it('allows a new category until 6 exist, ignoring archived ones', () => {
    expect(canAddCategory(six.slice(0, 5))).toEqual({ ok: true });
    expect(canAddCategory(six)).toEqual({ ok: false, reason: 'max-categories' });
    expect(canAddCategory([...six.slice(0, 5), { ...six[5]!, archivedAt: '2026-12-01T00:00:00Z' }])).toEqual({ ok: true });
  });
  it('offers only colours no active category uses', () => {
    expect(availableColors(categories)).toEqual(['red', 'purple', 'teal']);
  });
  it('allows up to 5 items per category', () => {
    expect(canAddItem({ ...games, items: ['1', '2', '3', '4'] })).toEqual({ ok: true });
    expect(canAddItem({ ...games, items: ['1', '2', '3', '4', '5'] })).toEqual({ ok: false, reason: 'max-items' });
  });
});

describe('adjustedLength', () => {
  it('moves by the delta within 15 and 240 minutes', () => {
    expect(adjustedLength(60, 15)).toBe(75);
    expect(adjustedLength(60, -15)).toBe(45);
    expect(adjustedLength(15, -15)).toBe(15);
    expect(adjustedLength(240, 15)).toBe(240);
  });
});

// Week cycle (ticket #15, part 1). WEEK = Mon 2026-12-07 … Sun 2026-12-13; NEXT = Mon 2026-12-14.
const NEXT = '2026-12-14';
const inWeek = (weekStart: string, categoryId: string, startedAt: Date, endedAt: Date, status: 'done' | 'cancelled' = 'done'): SlotRecord => ({
  id: `s${++n}`, categoryId, weekStart, startedAt: startedAt.toISOString(), lengthMin: 60, status, endedAt: endedAt.toISOString(),
});

describe('week rollover', () => {
  const lastWeekSlots = [
    done('g', new Date(2026, 11, 8, 10)), done('g', new Date(2026, 11, 9, 10)),
    done('r', new Date(2026, 11, 10, 10)), done('r', new Date(2026, 11, 11, 10)),
  ];
  const mondayNight = new Date(2026, 11, 14, 0, 1);
  const viewAt = (now: Date, p: WeekPlan | undefined, slots: SlotRecord[]) =>
    weekView({ plan: p, slots, categories, now, settings: DEFAULT_SETTINGS });

  it('shows the new week without a plan on Monday 00:01 when none was saved, unlocked and with nothing running', () => {
    const v = viewAt(mondayNight, undefined, []);
    expect(v).toMatchObject({ weekStart: NEXT, hasPlan: false, locked: false, running: null });
    expect(v.tiles).toEqual([]);
  });

  it('shows the saved plan of the new week, unlocked, with last week\'s slots ignored', () => {
    const next: WeekPlan = { weekStart: NEXT, allocations: { g: 1, p: 1 }, bonus: {} };
    const v = viewAt(mondayNight, next, lastWeekSlots);
    expect(v.weekStart).toBe(NEXT);
    expect(v.locked).toBe(false);
    expect(v.pace).toEqual({ left: 2, total: 2, done: 0, daysLeft: 7, status: 'on-track' });
  });

  it('is still the old week at Sunday 23:59 and the new week at Monday 00:00 across a DST change (Berlin, 2026-10-25/26)', () => {
    expect(viewAt(new Date(2026, 9, 25, 23, 59), undefined, []).weekStart).toBe('2026-10-19');
    expect(viewAt(new Date(2026, 9, 26, 0, 0), undefined, []).weekStart).toBe('2026-10-26');
    expect(viewAt(new Date(2026, 2, 29, 23, 59), undefined, []).weekStart).toBe('2026-03-23');
    expect(viewAt(new Date(2026, 2, 30, 0, 0), undefined, []).weekStart).toBe('2026-03-30');
  });
});

describe('recap', () => {
  const fourOfFive = [
    done('g', new Date(2026, 11, 8, 10)), done('g', new Date(2026, 11, 9, 10)),
    done('r', new Date(2026, 11, 10, 10)), done('r', new Date(2026, 11, 11, 10)),
    cancelled('p'),
  ];
  it('counts done against planned per category: 4 of 5, Games 2/2, Project 0/1, Reading 2/2', () => {
    const r = recap(plan, fourOfFive, categories);
    expect(r.done).toBe(4);
    expect(r.planned).toBe(5);
    expect(r.rows.map((x) => `${x.category.name} ${x.done}/${x.planned}`)).toEqual(['Games 2/2', 'Project 0/1', 'Reading 2/2']);
  });
  it('counts the planned-but-not-done slots as expired; cancelled ones are not done', () => {
    expect(recap(plan, fourOfFive, categories).expired).toBe(1);
    expect(recap(plan, [], categories).expired).toBe(5);
    expect(recap(plan, fourOfFive.slice(0, 4), categories).expired).toBe(1);
  });
  it('includes bonus slots in planned and done', () => {
    const r = recap({ ...plan, bonus: { g: 1 } }, [...fourOfFive, done('g', new Date(2026, 11, 12, 10))], categories);
    expect(r.rows.find((x) => x.category.id === 'g')).toMatchObject({ done: 3, planned: 3 });
    expect(r.done).toBe(5);
    expect(r.planned).toBe(6);
  });
  it('only counts slots started in that week and keeps archived categories by name', () => {
    const other = inWeek('2026-11-30', 'g', new Date(2026, 10, 30, 9), new Date(2026, 10, 30, 10));
    const r = recap(plan, [other, ...fourOfFive], [games, { ...project, archivedAt: '2026-12-12T00:00:00Z' }, reading]);
    expect(r.done).toBe(4);
    expect(r.rows.map((x) => x.category.name)).toEqual(['Games', 'Project', 'Reading']);
  });
  it('credits a slot started Sunday 23:50 and finished Monday 00:10 to the week it started in', () => {
    const late = inWeek(WEEK, 'p', new Date(2026, 11, 13, 23, 50), new Date(2026, 11, 14, 0, 10));
    const r = recap(plan, [...fourOfFive.slice(0, 4), late], categories);
    expect(r.done).toBe(5);
    expect(r.expired).toBe(0);
    expect(r.rows.find((x) => x.category.id === 'p')).toMatchObject({ done: 1, planned: 1 });
    const monday = weekView({ plan: undefined, slots: [late], categories, now: new Date(2026, 11, 14, 0, 11), settings: DEFAULT_SETTINGS });
    expect(monday.pace.done).toBe(0);
    expect(monday.strip.every((d) => d.dots.length === 0)).toBe(true);
  });
  it('skips categories with nothing planned and nothing done', () => {
    expect(recap({ ...plan, allocations: { g: 2 } }, [], categories).rows.map((x) => x.category.name)).toEqual(['Games']);
  });
});

describe('planDraft', () => {
  it('pre-fills last week\'s allocations for active categories, clamped to the max, 0 for unplanned ones', () => {
    const last: WeekPlan = { weekStart: WEEK, allocations: { g: 5, p: 1, gone: 2 }, bonus: { g: 1 } };
    expect(planDraft(last, [games, project, reading], 3)).toEqual({ g: 3, p: 1, r: 0 });
    expect(planDraft(last, [games, { ...project, archivedAt: '2026-12-12T00:00:00Z' }], 3)).toEqual({ g: 3 });
  });
  it('is all zero without a previous plan', () => {
    expect(planDraft(undefined, categories, 3)).toEqual({ g: 0, p: 0, r: 0 });
  });
});

describe('bonus slots', () => {
  const allDone = [
    done('g', new Date(2026, 11, 8, 10)), done('g', new Date(2026, 11, 9, 10)), done('p', new Date(2026, 11, 8, 12)),
    done('r', new Date(2026, 11, 10, 10)), done('r', new Date(2026, 11, 11, 10)),
  ];
  it('is complete only when every planned slot is done and none runs', () => {
    expect(view(allDone).complete).toBe(true);
    expect(view(allDone.slice(1)).complete).toBe(false);
    expect(view([...allDone.slice(1), running('g')]).complete).toBe(false);
    expect(view([], null).complete).toBe(false);
  });
  it('allows a bonus slot only when the week is complete', () => {
    expect(canAddBonus(view(allDone))).toEqual({ ok: true });
    expect(canAddBonus(view(allDone.slice(1)))).toEqual({ ok: false, reason: 'not-complete' });
    expect(canAddBonus(view([], null))).toEqual({ ok: false, reason: 'not-complete' });
  });
  it('a bonus in a category already at its max gives it one open slot again and updates pace', () => {
    const v = view(allDone, { ...plan, bonus: { g: 1 } });
    expect(v.complete).toBe(false);
    expect(v.tiles.map((t) => [t.category.name, t.open])).toEqual([['Games', 1]]);
    expect(v.pace).toEqual({ left: 1, total: 6, done: 5, daysLeft: 4, status: 'on-track' });
  });
});

describe('adjustedMax', () => {
  it('moves the per-category max by the delta within 1 and 5', () => {
    expect(adjustedMax(3, 1)).toBe(4);
    expect(adjustedMax(3, -1)).toBe(2);
    expect(adjustedMax(1, -1)).toBe(1);
    expect(adjustedMax(5, 1)).toBe(5);
  });
});
