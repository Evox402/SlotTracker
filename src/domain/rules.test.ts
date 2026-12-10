import { describe, expect, it } from 'vitest';
import { alertStep, canDeleteCategory, canStart, clampLength, stepAllocation, timerState, weekView } from './rules';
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

const running = (categoryId: string, startedAt: string, lengthMin = 60): SlotRecord => ({
  id: crypto.randomUUID(),
  categoryId,
  weekStart: '2026-06-01',
  startedAt,
  lengthMin,
  status: 'running',
});
const doneAt = (categoryId: string, endedAt: string): SlotRecord => ({
  id: crypto.randomUUID(),
  categoryId,
  weekStart: '2026-06-01',
  startedAt: '2026-06-02T08:00:00',
  lengthMin: 60,
  status: 'done',
  endedAt,
});

describe('timerState', () => {
  const s = running('read', '2026-06-04T10:00:00');
  it('counts down from the full length at the start', () => {
    expect(timerState(s, new Date(2026, 5, 4, 10, 0, 0))).toEqual({ remainingSec: 3600, overtime: false, overtimeSec: 0 });
  });
  it('is computed from the start time, not from ticks', () => {
    expect(timerState(s, new Date(2026, 5, 4, 10, 30, 30))).toMatchObject({ remainingSec: 1770, overtime: false });
  });
  it('rounds a partial second up so 59:59 shows right after the start', () => {
    expect(timerState(s, new Date(2026, 5, 4, 10, 0, 0, 400)).remainingSec).toBe(3600);
    expect(timerState(s, new Date(2026, 5, 4, 10, 0, 1)).remainingSec).toBe(3599);
  });
  it('is overtime from the moment the time is up', () => {
    expect(timerState(s, new Date(2026, 5, 4, 11, 0, 0))).toEqual({ remainingSec: 0, overtime: true, overtimeSec: 0 });
    expect(timerState(s, new Date(2026, 5, 4, 11, 2, 5))).toEqual({ remainingSec: 0, overtime: true, overtimeSec: 125 });
  });
  it('follows a changed length', () => {
    const longer = running('read', '2026-06-04T10:00:00', 75);
    expect(timerState(longer, new Date(2026, 5, 4, 11, 0, 0))).toMatchObject({ remainingSec: 900, overtime: false });
  });
});

describe('clampLength', () => {
  it('moves by 15', () => expect(clampLength(60, 15)).toBe(75));
  it('stops at 15', () => expect(clampLength(15, -15)).toBe(15));
  it('stops at 240', () => expect(clampLength(240, 15)).toBe(240));
});

describe('weekView with slots', () => {
  const p = plan({ read: 2, run: 1, code: 2 });
  it('reports the running slot and hides nothing else (the UI hides tiles)', () => {
    const r = running('read', '2026-06-04T10:00:00');
    const v = weekView({ plan: p, slots: [r], categories, now: thursday });
    expect(v.running).toEqual(r);
    expect(v.locked).toBe(true);
  });
  it('finds a running slot that was started in an earlier week', () => {
    const r = { ...running('read', '2026-05-27T10:00:00'), weekStart: '2026-05-25' };
    expect(weekView({ plan: p, slots: [r], categories, now: thursday }).running).toEqual(r);
  });
  it('does not lock this week for a slot started last week and still running', () => {
    const r = { ...running('read', '2026-05-31T23:30:00'), weekStart: '2026-05-25' };
    const monday = new Date(2026, 5, 1, 8, 0);
    const v = weekView({ plan: undefined, slots: [r], categories, now: monday });
    expect(v.locked).toBe(false);
    expect(v.running).toEqual(r);
  });
  it('puts a dot on the local day of endedAt, in the category colour order', () => {
    const slots = [doneAt('read', '2026-06-03T21:00:00'), doneAt('run', '2026-06-04T09:00:00'), doneAt('read', '2026-06-04T09:30:00')];
    const v = weekView({ plan: p, slots, categories, now: thursday });
    expect(v.days.map((d) => d.dots.map((c) => c.id))).toEqual([[], [], ['read'], ['run', 'read'], [], [], []]);
    expect(v.days.map((d) => d.state)).toEqual(['past', 'past', 'past', 'today', 'future', 'future', 'future']);
  });
  it('uses the local day of endedAt even when the slot started the day before', () => {
    const s = { ...doneAt('read', '2026-06-02T00:10:00'), startedAt: '2026-06-01T23:30:00' };
    const v = weekView({ plan: p, slots: [s], categories, now: thursday });
    expect(v.days[1].dots.map((c) => c.id)).toEqual(['read']);
  });
  it('does not dot cancelled slots', () => {
    const v = weekView({ plan: p, slots: [slot('read', 'cancelled')], categories, now: thursday });
    expect(v.days.flatMap((d) => d.dots)).toEqual([]);
  });
  it('lists categories without open slots as Done chips with done/total', () => {
    const slots = [doneAt('run', '2026-06-03T10:00:00'), doneAt('read', '2026-06-03T10:00:00')];
    const v = weekView({ plan: p, slots, categories, now: thursday });
    expect(v.doneChips.map((c) => [c.category.id, c.done, c.total])).toEqual([['run', 1, 1]]);
  });
  it('does not show a category with a running last slot as a Done chip', () => {
    const v = weekView({ plan: p, slots: [running('run', '2026-06-04T10:00:00')], categories, now: thursday });
    expect(v.doneChips).toEqual([]);
  });
});

describe('canStart', () => {
  const p = plan({ read: 1, run: 0 });
  const base = { plan: p, categories, now: thursday };
  it('allows a category with an open slot', () => {
    expect(canStart({ ...base, slots: [], categoryId: 'read' })).toEqual({ ok: true });
  });
  it('refuses while another slot runs', () => {
    expect(canStart({ ...base, slots: [running('run', '2026-06-04T10:00:00')], categoryId: 'read' })).toMatchObject({ ok: false });
  });
  it('refuses a category without open slots', () => {
    expect(canStart({ ...base, slots: [slot('read', 'done')], categoryId: 'read' })).toMatchObject({ ok: false });
    expect(canStart({ ...base, slots: [], categoryId: 'run' })).toMatchObject({ ok: false });
  });
  it('a cancelled slot is given back', () => {
    expect(canStart({ ...base, slots: [slot('read', 'cancelled')], categoryId: 'read' })).toEqual({ ok: true });
  });
});

describe('canDeleteCategory', () => {
  const p = plan({ read: 2, run: 1 });
  const base = { plan: p, categories, now: thursday };
  it('allows deleting while the week is not locked', () => {
    expect(canDeleteCategory({ ...base, slots: [], categoryId: 'read' })).toEqual({ ok: true });
  });
  it('refuses a category with open slots in a locked week', () => {
    const r = canDeleteCategory({ ...base, slots: [slot('run', 'done')], categoryId: 'read' });
    expect(r).toEqual({ ok: false, reason: 'Has open slots this week — delete after this week' });
  });
  it('allows a category whose slots are all done, and one without a plan', () => {
    expect(canDeleteCategory({ ...base, slots: [slot('run', 'done')], categoryId: 'run' })).toEqual({ ok: true });
    expect(canDeleteCategory({ ...base, slots: [slot('run', 'done')], categoryId: 'code' })).toEqual({ ok: true });
  });
  it('does not lock deletion of other categories for a slot started last week', () => {
    const r = { ...running('run', '2026-05-31T23:30:00'), weekStart: '2026-05-25' };
    const monday = new Date(2026, 5, 1, 8, 0);
    expect(canDeleteCategory({ ...base, now: monday, slots: [r], categoryId: 'read' })).toEqual({ ok: true });
  });
  it('refuses the category of the running slot', () => {
    const slots = [running('run', '2026-06-04T10:00:00')];
    expect(canDeleteCategory({ ...base, slots, categoryId: 'run' })).toMatchObject({ ok: false });
  });
});

describe('alertStep (fire time-up once)', () => {
  const s = { startedAt: '2026-06-04T10:00:00', lengthMin: 60 };
  const before = new Date(2026, 5, 4, 10, 59);
  const after = new Date(2026, 5, 4, 11, 0, 1);
  const fresh = { armed: false, fired: false };

  it('fires when the time runs out while the slot was seen running', () => {
    const seen = alertStep(fresh, s, before).state;
    expect(alertStep(seen, s, after).fire).toBe(true);
  });
  it('does not fire when the app is reopened already overtime', () => {
    expect(alertStep(fresh, s, after).fire).toBe(false);
  });
  it('does not fire a second time on later ticks', () => {
    const seen = alertStep(fresh, s, before).state;
    const fired = alertStep(seen, s, after).state;
    expect(alertStep(fired, s, new Date(2026, 5, 4, 11, 0, 5)).fire).toBe(false);
  });
  it('does not fire again when +15 min is added after the alert', () => {
    const seen = alertStep(fresh, s, before).state;
    const fired = alertStep(seen, s, after).state;
    const extended = { ...s, lengthMin: 75 };
    const running = alertStep(fired, extended, after).state;
    expect(alertStep(running, extended, new Date(2026, 5, 4, 11, 15, 1)).fire).toBe(false);
  });
});
