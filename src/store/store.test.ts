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
    await target.slots.start({ categoryId: games.id, weekStart: '2026-12-07', startedAt: '2026-12-13T22:50:00.000Z', lengthMin: 90 });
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

  describe('explains an invalid file in plain words, with the technical part as detail', () => {
    const DAMAGED = 'This backup is damaged: some of its information is missing or wrong.';
    type Json = Record<string, unknown>;
    type File = { [key: string]: unknown; categories: Json[]; plans: Json[]; slots: Json[] };
    const explained: [string, (f: File) => unknown, { message: string; detail?: string }][] = [
      ['another app', (f) => ({ ...f, app: 'other' }), { message: 'This file is not a SlotTracker backup.' }],
      ['a newer version', (f) => ({ ...f, schema: 99 }), { message: "This backup is in a format that this version of SlotTracker can't read.", detail: 'version 99, expected 1' }],
      ['a missing field', (f) => ({ ...f, exportedAt: undefined }), { message: DAMAGED, detail: 'The file has no valid exportedAt time.' }],
      ['a broken category', (f) => ({ ...f, categories: [{ ...f.categories[0], color: 'pink' }] }), { message: DAMAGED, detail: 'Category 1 has an unknown colour.' }],
      ['a slot without its category', (f) => ({ ...f, categories: [], plans: [] }), { message: "This backup is damaged: a slot belongs to a category that isn't in the file.", detail: 'Slot 1 refers to an unknown category.' }],
      ['a plan without its category', (f) => ({ ...f, plans: [{ weekStart: '2026-12-07', allocations: { ghost: 1 }, bonus: {} }] }), { message: "This backup is damaged: a plan includes a category that isn't in the file.", detail: 'The plan for 2026-12-07 refers to an unknown category (ghost).' }],
    ];

    it.each(explained)('%s', async (_, damage, error) => {
      await seed(store);
      const file = JSON.parse(await store.exportJson(EXPORTED_AT)) as File;
      expect(await store.importJson(JSON.stringify(damage(file)))).toEqual({ ok: false, error });
    });

    it('text that is not JSON', async () => {
      expect(await store.importJson('this is not json {')).toEqual({
        ok: false,
        error: { message: "This file can't be read as a backup. It may be damaged, or not a backup at all." },
      });
    });
  });

  describe('rejects an invalid file with a message and leaves the data untouched', () => {
    type Json = Record<string, unknown>;
    type File = { [key: string]: unknown; categories: Json[]; slots: Json[]; settings: Json };
    async function valid(): Promise<File> {
      await seed(store);
      return JSON.parse(await store.exportJson(EXPORTED_AT)) as File;
    }
    const slotOf = (f: File, status: string) => f.slots.find((x) => x.status === status) ?? {};
    const text = (value: unknown) => JSON.stringify(value);
    const cases: [string, (f: File) => string, RegExp][] = [
      ['not JSON', () => 'this is not json {', /can't be read/i],
      ['JSON but not an object', () => text([1, 2]), /not a SlotTracker backup/i],
      ['wrong app', (f) => text({ ...f, app: 'other' }), /not a SlotTracker backup/i],
      ['unknown schema', (f) => text({ ...f, schema: 99 }), /version 99/i],
      ['missing exportedAt', (f) => text({ ...f, exportedAt: undefined }), /exportedAt/i],
      ['missing settings', (f) => text({ ...f, settings: undefined }), /settings/i],
      ['settings out of range', (f) => text({ ...f, settings: { ...f.settings, defaultLengthMin: 7 } }), /slot length/i],
      ['category with an unknown colour', (f) => text({ ...f, categories: [{ ...f.categories[0], color: 'pink' }] }), /colour/i],
      ['category with more than 5 items', (f) => text({ ...f, categories: [{ ...f.categories[0], items: ['1', '2', '3', '4', '5', '6'] }] }), /items/i],
      ['plan for an unknown category', (f) => text({ ...f, plans: [{ weekStart: '2026-12-07', allocations: { nope: 1 }, bonus: {} }] }), /unknown category/i],
      ['plan for a date that is not a Monday', (f) => text({ ...f, plans: [{ weekStart: '2026-12-09', allocations: {}, bonus: {} }] }), /valid week/i],
      ['plan for an impossible date', (f) => text({ ...f, plans: [{ weekStart: '2026-13-45', allocations: {}, bonus: {} }] }), /valid week/i],
      ['plan above the max per category', (f) => text({ ...f, plans: [{ weekStart: '2026-12-07', allocations: { [String(f.categories[0]?.id)]: 5 }, bonus: {} }] }), /more than/i],
      ['slot for an unknown category', (f) => text({ ...f, slots: [{ ...slotOf(f, 'done'), categoryId: 'nope' }] }), /unknown category/i],
      ['done slot without endedAt', (f) => text({ ...f, slots: [{ ...slotOf(f, 'done'), endedAt: undefined }] }), /endedAt/i],
      ['two running slots', (f) => text({ ...f, slots: [slotOf(f, 'running'), { ...slotOf(f, 'running'), id: 'again' }] }), /running/i],
    ];
    it.each(cases)('%s', async (_name, broken, message) => {
      const file = await valid();
      const before = await snapshot(store);
      const result = await store.importJson(broken(file));
      expect(result.ok).toBe(false);
      expect(result.ok === false && (result.error.detail ?? result.error.message)).toMatch(message);
      expect(await snapshot(store)).toEqual(before);
    });
  });
});
