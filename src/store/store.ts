import Dexie, { type EntityTable } from 'dexie';
import { COLOR_KEYS, MAX_CATEGORIES, MAX_ITEMS, type ColorKey } from '../domain/palette';
import { clampLength } from '../domain/rules';
import type { Category, Settings, SlotRecord, WeekPlan } from '../domain/types';
import { weekStartOf, type WeekKey } from '../domain/week';

export type { Category, Settings, SlotRecord, WeekPlan } from '../domain/types';

const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  defaultLengthMin: 60,
  maxPerCategory: 3,
  setupDone: false,
};

function cleanName(raw: string, message: string): string {
  const name = raw.trim();
  if (!name) throw new Error(message);
  return name;
}

class SlotTrackerDb extends Dexie {
  categories!: EntityTable<Category, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  plans!: EntityTable<WeekPlan, 'weekStart'>;
  slots!: EntityTable<SlotRecord, 'id'>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ categories: 'id, order', settings: 'id' });
    this.version(2).stores({ categories: 'id, order', settings: 'id', plans: 'weekStart' });
    this.version(3).stores({
      categories: 'id, order',
      settings: 'id',
      plans: 'weekStart',
      slots: 'id, weekStart, status',
    });
  }
}

export function createStore(dbName = 'slottracker', now: () => Date = () => new Date()) {
  const db = new SlotTrackerDb(dbName);

  const activeCategories = () => db.categories.filter((c) => !c.archivedAt).toArray();

  const editItems = (id: string, change: (items: string[]) => string[]) =>
    db.transaction('rw', db.categories, async () => {
      const category = await db.categories.get(id);
      if (!category) throw new Error('Unknown category');
      await db.categories.update(id, { items: change(category.items) });
    });

  const endRunning = (id: string, status: 'done' | 'cancelled') =>
    db.transaction('rw', db.slots, async () => {
      const slot = await db.slots.get(id);
      if (slot?.status !== 'running') throw new Error('Slot is not running');
      await db.slots.put({ ...slot, status, endedAt: now().toISOString() } as SlotRecord);
    });

  return {
    categories: {
      /** Active (not deleted) categories in display order. */
      list: () => db.categories.orderBy('order').filter((c) => !c.archivedAt).toArray(),

      async add(rawName: string, color?: ColorKey): Promise<Category> {
        const name = cleanName(rawName, 'A category needs a name');
        return db.transaction('rw', db.categories, async () => {
          const existing = await activeCategories();
          if (existing.length >= MAX_CATEGORIES) {
            throw new Error(`At most ${MAX_CATEGORIES} categories`);
          }
          const used = new Set(existing.map((c) => c.color));
          if (color && used.has(color)) throw new Error('Colour already used');
          const chosen = color ?? COLOR_KEYS.find((k) => !used.has(k)) ?? COLOR_KEYS[0];
          const order = (await db.categories.toArray()).reduce((max, c) => Math.max(max, c.order + 1), 0);
          const category: Category = { id: crypto.randomUUID(), name, color: chosen, items: [], order };
          await db.categories.add(category);
          return category;
        });
      },

      async rename(id: string, rawName: string): Promise<void> {
        const name = cleanName(rawName, 'A category needs a name');
        await db.categories.update(id, { name });
      },

      /** Soft delete (ADR: past weeks keep the name). Frees the colour and the slot in the 6. */
      async remove(id: string): Promise<void> {
        await db.categories.update(id, { archivedAt: now().toISOString() });
      },

      addItem: (id: string, rawName: string) =>
        editItems(id, (items) => {
          const item = cleanName(rawName, 'An item needs a name');
          if (items.length >= MAX_ITEMS) throw new Error(`At most ${MAX_ITEMS} items`);
          return [...items, item];
        }),

      renameItem: (id: string, index: number, rawName: string) =>
        editItems(id, (items) => {
          const item = cleanName(rawName, 'An item needs a name');
          return items.map((existing, i) => (i === index ? item : existing));
        }),

      removeItem: (id: string, index: number) =>
        editItems(id, (items) => items.filter((_, i) => i !== index)),
    },
    plans: {
      get: (weekStart: WeekKey): Promise<WeekPlan | undefined> => db.plans.get(weekStart),
      async put(plan: WeekPlan): Promise<void> {
        await db.plans.put(plan);
      },
    },
    slots: {
      listForWeek: (weekStart: WeekKey): Promise<SlotRecord[]> =>
        db.slots.where('weekStart').equals(weekStart).sortBy('startedAt'),

      running: (): Promise<SlotRecord | undefined> => db.slots.where('status').equals('running').first(),

      /** Starts a slot now. At most one slot runs at a time. */
      start: (categoryId: string, lengthMin: number): Promise<SlotRecord> =>
        db.transaction('rw', db.slots, async () => {
          if (await db.slots.where('status').equals('running').first()) {
            throw new Error('A slot is already running');
          }
          const startedAt = now();
          const slot: SlotRecord = {
            id: crypto.randomUUID(),
            categoryId,
            weekStart: weekStartOf(startedAt),
            startedAt: startedAt.toISOString(),
            lengthMin,
            status: 'running',
          };
          await db.slots.add(slot);
          return slot;
        }),

      finish: (id: string) => endRunning(id, 'done'),
      cancel: (id: string) => endRunning(id, 'cancelled'),

      /** Changes the length of the running slot by `deltaMin`, within 15..240. */
      adjustLength: (id: string, deltaMin: number): Promise<void> =>
        db.transaction('rw', db.slots, async () => {
          const slot = await db.slots.get(id);
          if (slot?.status !== 'running') throw new Error('Slot is not running');
          await db.slots.update(id, { lengthMin: clampLength(slot.lengthMin, deltaMin) });
        }),
    },
    settings: {
      async get(): Promise<Settings> {
        return (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
      },
      async put(change: Partial<Omit<Settings, 'id'>>): Promise<void> {
        await db.transaction('rw', db.settings, async () => {
          const current = (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
          await db.settings.put({ ...current, ...change });
        });
      },
    },
    close: () => db.close(),
  };
}

export type Store = ReturnType<typeof createStore>;
