import Dexie, { type EntityTable } from 'dexie';
import { COLOR_KEYS, MAX_CATEGORIES, type ColorKey } from '../domain/palette';

export interface Category {
  id: string;
  name: string;
  color: ColorKey;
  items: string[];
  order: number;
  archivedAt?: string;
}

export interface Settings {
  id: 'settings';
  defaultLengthMin: number;
  maxPerCategory: number;
  setupDone: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  defaultLengthMin: 60,
  maxPerCategory: 3,
  setupDone: false,
};

class SlotTrackerDb extends Dexie {
  categories!: EntityTable<Category, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ categories: 'id, order', settings: 'id' });
  }
}

export function createStore(dbName = 'slottracker') {
  const db = new SlotTrackerDb(dbName);

  return {
    categories: {
      list: () => db.categories.orderBy('order').toArray(),

      async add(rawName: string): Promise<Category> {
        const name = rawName.trim();
        if (!name) throw new Error('A category needs a name');
        return db.transaction('rw', db.categories, async () => {
          const existing = await db.categories.toArray();
          if (existing.length >= MAX_CATEGORIES) {
            throw new Error(`At most ${MAX_CATEGORIES} categories`);
          }
          const used = new Set(existing.map((c) => c.color));
          const color = COLOR_KEYS.find((k) => !used.has(k)) ?? COLOR_KEYS[0];
          const order = existing.reduce((max, c) => Math.max(max, c.order + 1), 0);
          const category: Category = { id: crypto.randomUUID(), name, color, items: [], order };
          await db.categories.add(category);
          return category;
        });
      },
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
