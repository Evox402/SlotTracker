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
