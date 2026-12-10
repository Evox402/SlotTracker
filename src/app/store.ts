import { now } from './clock';
import { createStore } from '../store/store';

export const store = createStore('slottracker', now);
