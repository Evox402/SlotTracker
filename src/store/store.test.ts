import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createStore } from './store';

let dbName: string;
beforeEach(() => {
  dbName = `test-${crypto.randomUUID()}`;
});

describe('store categories', () => {
  it('lists nothing on a fresh database', async () => {
    const store = createStore(dbName);
    expect(await store.categories.list()).toEqual([]);
  });

  it('round-trips a category through a reopened database', async () => {
    const first = createStore(dbName);
    await first.categories.add('Reading');
    first.close();

    const reopened = createStore(dbName);
    const categories = await reopened.categories.list();
    expect(categories.map((c) => c.name)).toEqual(['Reading']);
    expect(categories[0].items).toEqual([]);
  });

  it('keeps categories in the order they were added, each with its own colour', async () => {
    const store = createStore(dbName);
    await store.categories.add('Reading');
    await store.categories.add('Running');
    const categories = await store.categories.list();
    expect(categories.map((c) => c.name)).toEqual(['Reading', 'Running']);
    expect(categories[0].color).not.toBe(categories[1].color);
  });

  it('trims the name', async () => {
    const store = createStore(dbName);
    await store.categories.add('  Reading  ');
    expect((await store.categories.list())[0].name).toBe('Reading');
  });

  it('rejects an empty name', async () => {
    const store = createStore(dbName);
    await expect(store.categories.add('   ')).rejects.toThrow('A category needs a name');
  });

  it('refuses a 7th category (max 6)', async () => {
    const store = createStore(dbName);
    for (const n of ['a', 'b', 'c', 'd', 'e', 'f']) await store.categories.add(n);
    await expect(store.categories.add('g')).rejects.toThrow('At most 6 categories');
  });
});

describe('store categories: colours, rename, items, delete', () => {
  it('adds a category with a chosen colour', async () => {
    const store = createStore(dbName);
    const c = await store.categories.add('Reading', 'purple');
    expect(c.color).toBe('purple');
  });

  it('refuses a colour that another category already uses', async () => {
    const store = createStore(dbName);
    await store.categories.add('Reading', 'purple');
    await expect(store.categories.add('Running', 'purple')).rejects.toThrow('Colour already used');
  });

  it('renames a category and keeps it after reopening', async () => {
    const first = createStore(dbName);
    const c = await first.categories.add('Reading');
    await first.categories.rename(c.id, '  Books ');
    first.close();
    const reopened = createStore(dbName);
    expect((await reopened.categories.list())[0].name).toBe('Books');
  });

  it('rejects renaming to an empty name', async () => {
    const store = createStore(dbName);
    const c = await store.categories.add('Reading');
    await expect(store.categories.rename(c.id, ' ')).rejects.toThrow('A category needs a name');
  });

  it('adds, renames and removes items', async () => {
    const store = createStore(dbName);
    const c = await store.categories.add('Reading');
    await store.categories.addItem(c.id, 'Dune');
    await store.categories.addItem(c.id, 'Emma');
    await store.categories.renameItem(c.id, 0, 'Dune Messiah');
    await store.categories.removeItem(c.id, 1);
    expect((await store.categories.list())[0].items).toEqual(['Dune Messiah']);
  });

  it('refuses a 6th item and an empty item', async () => {
    const store = createStore(dbName);
    const c = await store.categories.add('Reading');
    for (const i of ['a', 'b', 'c', 'd', 'e']) await store.categories.addItem(c.id, i);
    await expect(store.categories.addItem(c.id, 'f')).rejects.toThrow('At most 5 items');
    const d = await store.categories.add('Running');
    await expect(store.categories.addItem(d.id, '  ')).rejects.toThrow('An item needs a name');
  });

  it('removing a category hides it from the list and frees its colour and slot count', async () => {
    const store = createStore(dbName);
    const c = await store.categories.add('Reading', 'teal');
    await store.categories.remove(c.id);
    expect(await store.categories.list()).toEqual([]);
    await expect(store.categories.add('Again', 'teal')).resolves.toMatchObject({ color: 'teal' });
  });

  it('allows a new category after deleting one at the maximum of 6', async () => {
    const store = createStore(dbName);
    const made = [];
    for (const n of ['a', 'b', 'c', 'd', 'e', 'f']) made.push(await store.categories.add(n));
    await store.categories.remove(made[0].id);
    await expect(store.categories.add('g')).resolves.toBeDefined();
  });
});

describe('store plans', () => {
  it('returns undefined for a week without a plan', async () => {
    const store = createStore(dbName);
    expect(await store.plans.get('2026-06-01')).toBeUndefined();
  });

  it('saves a plan and reads it back after reopening', async () => {
    const first = createStore(dbName);
    await first.plans.put({ weekStart: '2026-06-01', allocations: { a: 2, b: 1 }, bonus: {} });
    first.close();
    const reopened = createStore(dbName);
    expect(await reopened.plans.get('2026-06-01')).toEqual({
      weekStart: '2026-06-01',
      allocations: { a: 2, b: 1 },
      bonus: {},
    });
  });

  it('replaces the plan of the same week', async () => {
    const store = createStore(dbName);
    await store.plans.put({ weekStart: '2026-06-01', allocations: { a: 2 }, bonus: {} });
    await store.plans.put({ weekStart: '2026-06-01', allocations: { a: 1 }, bonus: {} });
    expect((await store.plans.get('2026-06-01'))?.allocations).toEqual({ a: 1 });
  });
});

describe('store settings', () => {
  it('defaults to setup not done, 60 min slots and 3 per category', async () => {
    const store = createStore(dbName);
    expect(await store.settings.get()).toEqual({
      id: 'settings',
      defaultLengthMin: 60,
      maxPerCategory: 3,
      setupDone: false,
    });
  });

  it('persists a change across a reopened database', async () => {
    const first = createStore(dbName);
    await first.settings.put({ setupDone: true });
    first.close();

    const reopened = createStore(dbName);
    const settings = await reopened.settings.get();
    expect(settings.setupDone).toBe(true);
    expect(settings.defaultLengthMin).toBe(60);
  });
});

describe('store slots', () => {
  const at = (iso: string) => () => new Date(iso);

  it('starts a running slot for the week of its start time', async () => {
    const store = createStore(dbName, at('2026-06-04T10:00:00'));
    const slot = await store.slots.start('cat-a', 60);
    expect(slot).toMatchObject({ categoryId: 'cat-a', weekStart: '2026-06-01', lengthMin: 60, status: 'running' });
    expect(new Date(slot.startedAt).getTime()).toBe(new Date('2026-06-04T10:00:00').getTime());
    expect(await store.slots.running()).toEqual(slot);
    expect(await store.slots.listForWeek('2026-06-01')).toEqual([slot]);
  });

  it('allows only one running slot', async () => {
    const store = createStore(dbName, at('2026-06-04T10:00:00'));
    await store.slots.start('cat-a', 60);
    await expect(store.slots.start('cat-b', 60)).rejects.toThrow(/already running/);
    expect(await store.slots.listForWeek('2026-06-01')).toHaveLength(1);
  });

  it('allows a new slot once the running one is done or cancelled', async () => {
    const store = createStore(dbName, at('2026-06-04T10:00:00'));
    const first = await store.slots.start('cat-a', 60);
    await store.slots.finish(first.id);
    const second = await store.slots.start('cat-a', 60);
    await store.slots.cancel(second.id);
    await store.slots.start('cat-b', 60);
    const slots = await store.slots.listForWeek('2026-06-01');
    expect(slots.map((s) => s.status).sort()).toEqual(['cancelled', 'done', 'running']);
    for (const s of slots.filter((x) => x.status !== 'running')) expect(s).toHaveProperty('endedAt');
  });

  it('stamps endedAt with the time of finishing', async () => {
    let t = new Date('2026-06-04T10:00:00');
    const store = createStore(dbName, () => t);
    const s = await store.slots.start('cat-a', 60);
    t = new Date('2026-06-04T10:50:00');
    await store.slots.finish(s.id);
    const [done] = await store.slots.listForWeek('2026-06-01');
    expect(done).toMatchObject({ status: 'done' });
    expect(new Date((done as { endedAt: string }).endedAt).getTime()).toBe(t.getTime());
    expect(await store.slots.running()).toBeUndefined();
  });

  it('changes the length of the running slot, clamped to 15..240', async () => {
    const store = createStore(dbName, at('2026-06-04T10:00:00'));
    const s = await store.slots.start('cat-a', 60);
    await store.slots.adjustLength(s.id, 15);
    expect((await store.slots.running())?.lengthMin).toBe(75);
    await store.slots.adjustLength(s.id, 1000);
    expect((await store.slots.running())?.lengthMin).toBe(240);
    await store.slots.adjustLength(s.id, -1000);
    expect((await store.slots.running())?.lengthMin).toBe(15);
  });

  it('survives a reopened database', async () => {
    const first = createStore(dbName, at('2026-06-04T10:00:00'));
    const s = await first.slots.start('cat-a', 60);
    first.close();
    expect(await createStore(dbName).slots.running()).toEqual(s);
  });

  it('refuses to finish a slot that is not running', async () => {
    const store = createStore(dbName, at('2026-06-04T10:00:00'));
    const s = await store.slots.start('cat-a', 60);
    await store.slots.finish(s.id);
    await expect(store.slots.finish(s.id)).rejects.toThrow();
    await expect(store.slots.cancel(s.id)).rejects.toThrow();
  });
});
