import { MAX_ITEMS } from './domain/palette';

export const strings = {
  appName: 'SlotTracker',
  setup: {
    title: 'Create your categories',
    hint: 'Add 1–6 areas you want to spend time on',
    nameLabel: 'Category name',
    add: 'Add',
    next: 'Next',
    max: 'You can have up to 6 categories',
    placeholder: 'e.g. Reading',
    listLabel: 'Your categories',
    addFailed: 'Could not save the category. Please try again.',
    nextFailed: 'Could not continue. Please try again.',
  },
  errors: { loadFailed: 'Something went wrong loading your data. Reload the app to try again.' },
  itemCount: (count: number) => `${count}/${MAX_ITEMS}`,
  tabs: { week: 'Week', categories: 'Categories', settings: 'Settings', label: 'Main' },
  week: { title: 'Week', placeholder: 'Your week will show up here.' },
  categories: { title: 'Categories' },
  settings: {
    title: 'Settings',
    storage: 'Storage',
    persistent: 'persistent',
    mayBeCleared: 'may be cleared',
    checking: 'checking…',
  },
};
