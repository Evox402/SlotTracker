import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import type { Category } from '../store/store';
import { store } from './store';

export function useCategories(): Category[] | undefined {
  const [categories, setCategories] = useState<Category[]>();
  useEffect(() => {
    const sub = liveQuery(() => store.categories.list()).subscribe({
      next: setCategories,
      error: (e) => {
        throw e;
      },
    });
    return () => sub.unsubscribe();
  }, []);
  return categories;
}

export function addCategory(name: string): Promise<Category> {
  return store.categories.add(name);
}
