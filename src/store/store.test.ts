import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createStore, type Store } from './store';

let store: Store;
let n = 0;
beforeEach(() => {
  store = createStore(`test-${++n}`);
});

describe('categories', () => {
  it('stores a category and returns it after a fresh store opens the same database', async () => {
    const name = `round-trip-${++n}`;
    const first = createStore(name);
    const added = await first.categories.add({ name: 'Reading', color: 'amber' });
    const second = createStore(name);
    expect(await second.categories.list()).toEqual([
      { id: added.id, name: 'Reading', color: 'amber', items: [], order: 0 },
    ]);
  });

  it('keeps categories in creation order and updates name and items', async () => {
    const a = await store.categories.add({ name: 'Games', color: 'blue' });
    await store.categories.add({ name: 'Project', color: 'green' });
    await store.categories.update(a.id, { name: 'Gaming', items: ['Forza'] });
    const list = await store.categories.list();
    expect(list.map((c) => c.name)).toEqual(['Gaming', 'Project']);
    expect(list[0]?.items).toEqual(['Forza']);
  });

  it('archives instead of deleting, so past weeks keep the name', async () => {
    const a = await store.categories.add({ name: 'Games', color: 'blue' });
    await store.categories.archive(a.id, '2026-12-10T10:00:00.000Z');
    const all = await store.categories.list();
    expect(all[0]?.archivedAt).toBe('2026-12-10T10:00:00.000Z');
  });
});

describe('plans and settings', () => {
  it('round-trips a week plan', async () => {
    const plan = { weekStart: '2026-12-07', allocations: { g: 2 }, bonus: {} };
    await store.plans.put(plan);
    expect(await store.plans.get('2026-12-07')).toEqual(plan);
    expect(await store.plans.get('2026-12-14')).toBeUndefined();
  });

  it('defaults settings to 60 min, max 3, setup not done, and merges updates', async () => {
    expect(await store.settings.get()).toEqual({ id: 'settings', defaultLengthMin: 60, maxPerCategory: 3, setupDone: false });
    await store.settings.put({ setupDone: true });
    expect((await store.settings.get()).setupDone).toBe(true);
    expect((await store.settings.get()).defaultLengthMin).toBe(60);
  });
});

describe('slots', () => {
  it('starts a running slot and lists it for its week', async () => {
    const slot = await store.slots.start({ categoryId: 'g', weekStart: '2026-12-07', startedAt: '2026-12-10T10:00:00.000Z', lengthMin: 60 });
    expect(slot.status).toBe('running');
    expect(await store.slots.running()).toEqual(slot);
    expect(await store.slots.listForWeek('2026-12-07')).toEqual([slot]);
  });

  it('refuses a second running slot', async () => {
    const input = { categoryId: 'g', weekStart: '2026-12-07', startedAt: '2026-12-10T10:00:00.000Z', lengthMin: 60 };
    await store.slots.start(input);
    await expect(store.slots.start({ ...input, categoryId: 'p' })).rejects.toThrow(/already running/i);
    expect(await store.slots.listForWeek('2026-12-07')).toHaveLength(1);
  });

  it('finishes and cancels, after which another slot may start', async () => {
    const input = { categoryId: 'g', weekStart: '2026-12-07', startedAt: '2026-12-10T10:00:00.000Z', lengthMin: 60 };
    const a = await store.slots.start(input);
    await store.slots.finish(a.id, '2026-12-10T11:00:00.000Z');
    const b = await store.slots.start({ ...input, startedAt: '2026-12-10T11:01:00.000Z' });
    await store.slots.cancel(b.id, '2026-12-10T11:05:00.000Z');
    const list = await store.slots.listForWeek('2026-12-07');
    expect(list.map((s) => s.status)).toEqual(['done', 'cancelled']);
    expect(await store.slots.running()).toBeUndefined();
  });

  it('changes the length of a running slot', async () => {
    const a = await store.slots.start({ categoryId: 'g', weekStart: '2026-12-07', startedAt: '2026-12-10T10:00:00.000Z', lengthMin: 60 });
    await store.slots.adjustLength(a.id, 75);
    expect((await store.slots.running())?.lengthMin).toBe(75);
  });
});
