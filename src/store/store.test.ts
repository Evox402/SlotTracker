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

describe('backup (export and import)', () => {
  const EXPORTED_AT = '2026-12-13T20:00:00.000Z';

  async function seed(target: Store) {
    const games = await target.categories.add({ name: 'Games', color: 'blue' });
    const reading = await target.categories.add({ name: 'Reading', color: 'amber' });
    await target.categories.update(games.id, { items: ['Forza', 'Mario'] });
    await target.categories.archive(reading.id, '2026-12-12T09:00:00.000Z');
    await target.plans.put({ weekStart: '2026-12-07', allocations: { [games.id]: 2, [reading.id]: 1 }, bonus: { [games.id]: 1 } });
    await target.plans.put({ weekStart: '2026-12-14', allocations: { [games.id]: 3 }, bonus: {} });
    const a = await target.slots.start({ categoryId: games.id, weekStart: '2026-12-07', startedAt: '2026-12-08T10:00:00.000Z', lengthMin: 60 });
    await target.slots.finish(a.id, '2026-12-08T11:00:00.000Z');
    const b = await target.slots.start({ categoryId: reading.id, weekStart: '2026-12-07', startedAt: '2026-12-09T10:00:00.000Z', lengthMin: 45 });
    await target.slots.cancel(b.id, '2026-12-09T10:05:00.000Z');
    await target.slots.start({ categoryId: games.id, weekStart: '2026-12-07', startedAt: '2026-12-13T23:50:00.000Z', lengthMin: 90 });
    await target.settings.put({ defaultLengthMin: 90, maxPerCategory: 4, setupDone: true });
  }

  async function snapshot(target: Store) {
    const plans = await Promise.all(['2026-12-07', '2026-12-14'].map((w) => target.plans.get(w)));
    return {
      categories: await target.categories.list(),
      plans,
      slots: await target.slots.listForWeek('2026-12-07'),
      settings: await target.settings.get(),
    };
  }

  it('exports app, schema, exportedAt, settings, categories, plans and slots', async () => {
    await seed(store);
    const file = JSON.parse(await store.exportJson(EXPORTED_AT));
    expect(Object.keys(file).sort()).toEqual(['app', 'categories', 'exportedAt', 'plans', 'schema', 'settings', 'slots']);
    expect(file).toMatchObject({ app: 'slottracker', schema: 1, exportedAt: EXPORTED_AT });
    expect(file.categories).toHaveLength(2);
    expect(file.plans).toHaveLength(2);
    expect(file.slots).toHaveLength(3);
    expect(file.settings).toMatchObject({ defaultLengthMin: 90, maxPerCategory: 4, setupDone: true });
  });

  it('restores everything exactly in a fresh database (export → import round-trip)', async () => {
    await seed(store);
    const text = await store.exportJson(EXPORTED_AT);
    const fresh = createStore(`fresh-${++n}`);
    expect(await fresh.importJson(text)).toEqual({ ok: true });
    expect(await snapshot(fresh)).toEqual(await snapshot(store));
    expect(await fresh.slots.running()).toEqual(await store.slots.running());
  });

  it('replaces existing data entirely', async () => {
    await seed(store);
    const text = await store.exportJson(EXPORTED_AT);
    const other = createStore(`other-${++n}`);
    await other.categories.add({ name: 'Leftover', color: 'red' });
    await other.plans.put({ weekStart: '2026-11-30', allocations: {}, bonus: {} });
    await other.importJson(text);
    expect((await other.categories.list()).map((c) => c.name)).toEqual(['Games', 'Reading']);
    expect(await other.plans.get('2026-11-30')).toBeUndefined();
  });

  describe('rejects an invalid file with a message and leaves the data untouched', () => {
    async function valid() {
      await seed(store);
      return JSON.parse(await store.exportJson(EXPORTED_AT)) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    }
    const slotOf = (f: Record<string, any>, status: string) => f.slots.find((x: { status: string }) => x.status === status); // eslint-disable-line @typescript-eslint/no-explicit-any
    const cases: [string, (f: Record<string, any>) => unknown, RegExp][] = [ // eslint-disable-line @typescript-eslint/no-explicit-any
      ['not JSON', () => 'this is not json {', /not valid JSON/i],
      ['JSON but not an object', () => [1, 2], /not a SlotTracker backup/i],
      ['wrong app', (f) => ({ ...f, app: 'other' }), /not a SlotTracker backup/i],
      ['unknown schema', (f) => ({ ...f, schema: 99 }), /version 99/i],
      ['missing settings', (f) => ({ ...f, settings: undefined }), /settings/i],
      ['settings out of range', (f) => ({ ...f, settings: { ...f.settings, defaultLengthMin: 7 } }), /slot length/i],
      ['category with an unknown colour', (f) => ({ ...f, categories: [{ ...f.categories[0], color: 'pink' }] }), /colour/i],
      ['category with more than 5 items', (f) => ({ ...f, categories: [{ ...f.categories[0], items: ['1', '2', '3', '4', '5', '6'] }] }), /items/i],
      ['plan for an unknown category', (f) => ({ ...f, plans: [{ weekStart: '2026-12-07', allocations: { nope: 1 }, bonus: {} }] }), /unknown category/i],
      ['slot for an unknown category', (f) => ({ ...f, slots: [{ ...slotOf(f, 'done'), categoryId: 'nope' }] }), /unknown category/i],
      ['done slot without endedAt', (f) => ({ ...f, slots: [{ ...slotOf(f, 'done'), endedAt: undefined }] }), /endedAt/i],
      ['two running slots', (f) => ({ ...f, slots: [slotOf(f, 'running'), { ...slotOf(f, 'running'), id: 'again' }] }), /running/i],
    ];
    it.each(cases)('%s', async (_name, break_, message) => {
      const file = await valid();
      const before = await snapshot(store);
      const result = await store.importJson(typeof break_(file) === 'string' ? (break_(file) as string) : JSON.stringify(break_(file)));
      expect(result.ok).toBe(false);
      expect(result.ok === false && result.error).toMatch(message);
      expect(await snapshot(store)).toEqual(before);
    });
  });
});
