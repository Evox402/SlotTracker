import type { Category } from '../store/store';
import { store } from './store';
import { useLiveQuery } from './useLiveQuery';

const listCategories = () => store.categories.list();

export const useCategories = (): Category[] | undefined => useLiveQuery(listCategories);

export const addCategory = (name: string): Promise<Category> => store.categories.add(name);
