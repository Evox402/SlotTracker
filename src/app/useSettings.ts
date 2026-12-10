import type { Settings } from '../store/store';
import { store } from './store';
import { useLiveQuery } from './useLiveQuery';

const getSettings = () => store.settings.get();

export const useSettings = (): Settings | undefined => useLiveQuery(getSettings);

export const finishSetup = () => store.settings.put({ setupDone: true });
