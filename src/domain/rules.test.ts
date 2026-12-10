import { describe, expect, it } from 'vitest';
import { stepAllocation, weekView } from './rules';
import type { Category, SlotRecord, WeekPlan } from './types';

const cat = (id: string, order: number): Category => ({
  id,
  name: id,
  color: 'blue',
  items: [],
  order,
});
const categories = [cat('read', 0), cat('run', 1), cat('code', 2)];
const thursday = new Date(2026, 5, 4, 10, 0); // Thu 2026-06-04, week of 2026-06-01
const plan = (allocations: Record<string, number>, bonus = {}): WeekPlan => ({
  weekStart: '2026-06-01',
  allocations,
  bonus,
});
const slot = (categoryId: string, status: 'done' | 'running' | 'cancelled'): SlotRecord =>
  status === 'running'
    ? { id: crypto.randomUUID(), categoryId, weekStart: '2026-06-01', startedAt: '2026-06-02T08:00:00', lengthMin: 60, status }
    : {
        id: crypto.randomUUID(),
        categoryId,
        weekStart: '2026-06-01',
        startedAt: '2026-06-02T08:00:00',
        lengthMin: 60,
        status,
        endedAt: '2026-06-02T09:00:00',
      };

describe('weekView', () => {
  it('reports no plan when there is no plan record', () => {
    const v = weekView({ plan: undefined, slots: [], categories, now: thursday });
    expect(v.hasPlan).toBe(false);
    expect(v.tiles).toEqual([]);
  });

  it('reports no plan when every allocation is 0', () => {
    const v = weekView({ plan: plan({ read: 0, run: 0 }), slots: [], categories, now: thursday });
    expect(v.hasPlan).toBe(false);
  });

  it('plan 2/1/2 on a Thursday: 5 left, 0 of 5 done, 4 days to go', () => {
    const v = weekView({ plan: plan({ read: 2, run: 1, code: 2 }), slots: [], categories, now: thursday });
    expect(v).toMatchObject({ hasPlan: true, planned: 5, done: 0, left: 5, daysLeft: 4, locked: false });
    expect(v.tiles.map((t) => [t.category.id, t.open])).toEqual([
      ['read', 2],
      ['run', 1],
      ['code', 2],
    ]);
  });

  it('shows tiles only for categories with open slots, in category order', () => {
    const v = weekView({ plan: plan({ read: 0, run: 1, code: 2 }), slots: [], categories, now: thursday });
    expect(v.tiles.map((t) => t.category.id)).toEqual(['run', 'code']);
  });

  it('subtracts done and running slots from open, counts only done as done, and locks the week', () => {
    const slots = [slot('read', 'done'), slot('run', 'running'), slot('code', 'cancelled')];
    const v = weekView({ plan: plan({ read: 2, run: 1, code: 2 }), slots, categories, now: thursday });
    expect(v).toMatchObject({ planned: 5, done: 1, left: 3, locked: true });
    expect(v.tiles.map((t) => [t.category.id, t.open])).toEqual([
      ['read', 1],
      ['code', 2],
    ]);
  });

  it('includes bonus slots in planned', () => {
    const v = weekView({ plan: plan({ read: 1 }, { read: 1 }), slots: [], categories, now: thursday });
    expect(v.planned).toBe(2);
  });

  it('ignores allocations of categories that no longer exist', () => {
    const v = weekView({ plan: plan({ read: 1, gone: 3 }), slots: [], categories, now: thursday });
    expect(v.planned).toBe(1);
  });

  it('ignores slots of other weeks when computing lock and done', () => {
    const old = { ...slot('read', 'done'), weekStart: '2026-05-25' };
    const v = weekView({ plan: plan({ read: 1 }), slots: [old], categories, now: thursday });
    expect(v).toMatchObject({ done: 0, left: 1, locked: false });
  });
});

describe('stepAllocation', () => {
  it('adds one', () => expect(stepAllocation(1, 1, 3)).toBe(2));
  it('stays at the max when adding', () => expect(stepAllocation(3, 1, 3)).toBe(3));
  it('removes one', () => expect(stepAllocation(2, -1, 3)).toBe(1));
  it('stays at 0 when removing', () => expect(stepAllocation(0, -1, 3)).toBe(0));
});
