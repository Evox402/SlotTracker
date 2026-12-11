import Dexie, { type EntityTable } from 'dexie';
import {
  DEFAULT_SETTINGS,
  type Category,
  type ColorKey,
  type Settings,
  type SlotRecord,
  type WeekKey,
  type WeekPlan,
} from '../domain/types';

export interface StartSlotInput {
  categoryId: string;
  weekStart: WeekKey;
  startedAt: string;
  lengthMin: number;
}

export interface Store {
  categories: {
    list(): Promise<Category[]>;
    add(input: { name: string; color: ColorKey }): Promise<Category>;
    update(id: string, patch: Partial<Pick<Category, 'name' | 'color' | 'items'>>): Promise<void>;
    archive(id: string, at: string): Promise<void>;
  };
  plans: {
    get(weekStart: WeekKey): Promise<WeekPlan | undefined>;
    put(plan: WeekPlan): Promise<void>;
  };
  slots: {
    start(input: StartSlotInput): Promise<SlotRecord>;
    finish(id: string, endedAt: string): Promise<void>;
    cancel(id: string, endedAt: string): Promise<void>;
    adjustLength(id: string, lengthMin: number): Promise<void>;
    listForWeek(weekStart: WeekKey): Promise<SlotRecord[]>;
    running(): Promise<SlotRecord | undefined>;
  };
  settings: {
    get(): Promise<Settings>;
    put(patch: Partial<Omit<Settings, 'id'>>): Promise<void>;
  };
}

type Db = Dexie & {
  categories: EntityTable<Category, 'id'>;
  plans: EntityTable<WeekPlan, 'weekStart'>;
  slots: EntityTable<SlotRecord, 'id'>;
  settings: EntityTable<Settings, 'id'>;
};

export function createStore(dbName = 'slottracker'): Store {
  const db = new Dexie(dbName) as Db;
  db.version(1).stores({
    categories: 'id, order',
    plans: 'weekStart',
    slots: 'id, weekStart, status',
    settings: 'id',
  });

  const requireSlot = async (id: string) => {
    const slot = await db.slots.get(id);
    if (!slot) throw new Error(`Unknown slot ${id}`);
    return slot;
  };

  const end = (status: 'done' | 'cancelled') => (id: string, endedAt: string) =>
    db.transaction('rw', db.slots, async () => {
      const { categoryId, weekStart, startedAt, lengthMin } = await requireSlot(id);
      const base = { id, categoryId, weekStart, startedAt, lengthMin, endedAt };
      await db.slots.put(status === 'done' ? { ...base, status: 'done' } : { ...base, status: 'cancelled' });
    });

  return {
    categories: {
      list: () => db.categories.orderBy('order').toArray(),
      add: ({ name, color }) =>
        db.transaction('rw', db.categories, async () => {
          const last = await db.categories.orderBy('order').last();
          const category: Category = { id: crypto.randomUUID(), name, color, items: [], order: last ? last.order + 1 : 0 };
          await db.categories.add(category);
          return category;
        }),
      update: async (id, patch) => {
        await db.categories.update(id, patch);
      },
      archive: async (id, at) => {
        await db.categories.update(id, { archivedAt: at });
      },
    },
    plans: {
      get: (weekStart) => db.plans.get(weekStart),
      put: async (plan) => {
        await db.plans.put(plan);
      },
    },
    slots: {
      start: (input) =>
        db.transaction('rw', db.slots, async () => {
          if (await db.slots.where('status').equals('running').count()) throw new Error('A slot is already running');
          const slot: SlotRecord = { ...input, id: crypto.randomUUID(), status: 'running' };
          await db.slots.add(slot);
          return slot;
        }),
      finish: end('done'),
      cancel: end('cancelled'),
      adjustLength: async (id, lengthMin) => {
        await db.slots.update(id, { lengthMin });
      },
      listForWeek: (weekStart) => db.slots.where('weekStart').equals(weekStart).sortBy('startedAt'),
      running: () => db.slots.where('status').equals('running').first(),
    },
    settings: {
      get: async () => (await db.settings.get('settings')) ?? DEFAULT_SETTINGS,
      put: async (patch) => {
        await db.transaction('rw', db.settings, async () => {
          const current = (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
          await db.settings.put({ ...current, ...patch });
        });
      },
    },
  };
}
