import { describe, expect, it } from 'vitest';
import { adjustedLength, availableColors, canAddCategory, canAddItem, canDeleteCategory, canEditPlan, canStart, clampCount, timerState, weekView } from './rules';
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
