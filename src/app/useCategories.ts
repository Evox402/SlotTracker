import type { ColorKey } from '../domain/palette';
import type { Category } from '../store/store';
import { store } from './store';
import { useLiveQuery } from './useLiveQuery';

const listCategories = () => store.categories.list();

export const useCategories = (): Category[] | undefined => useLiveQuery(listCategories);

export const addCategory = (name: string, color?: ColorKey): Promise<Category> =>
  store.categories.add(name, color);
export const renameCategory = (id: string, name: string) => store.categories.rename(id, name);
export const deleteCategory = (id: string) => store.categories.remove(id);
export const addItem = (id: string, name: string) => store.categories.addItem(id, name);
export const renameItem = (id: string, index: number, name: string) =>
  store.categories.renameItem(id, index, name);
export const removeItem = (id: string, index: number) => store.categories.removeItem(id, index);
