export type WeekKey = string; // "YYYY-MM-DD", always a Monday

export type ColorKey = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'teal';
export const COLOR_KEYS: readonly ColorKey[] = ['blue', 'green', 'amber', 'red', 'purple', 'teal'];

export const MAX_CATEGORIES = 6;
export const MAX_ITEMS = 5;
export const MIN_LENGTH_MIN = 15;
export const MAX_LENGTH_MIN = 240;
export const LENGTH_STEP_MIN = 15;
export const MIN_MAX_PER_CATEGORY = 1;
export const MAX_MAX_PER_CATEGORY = 5;

export interface Settings {
  id: 'settings';
  defaultLengthMin: number;
  maxPerCategory: number;
  setupDone: boolean;
}

export interface Category {
  id: string;
  name: string;
  color: ColorKey;
  items: string[];
  order: number;
  archivedAt?: string;
}

export interface WeekPlan {
  weekStart: WeekKey;
  allocations: Record<string, number>;
  bonus: Record<string, number>;
}

export type SlotRecord = {
  id: string;
  categoryId: string;
  weekStart: WeekKey;
  startedAt: string;
  lengthMin: number;
} & (
  | { status: 'running' }
  | { status: 'done'; endedAt: string }
  | { status: 'cancelled'; endedAt: string }
);

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  defaultLengthMin: 60,
  maxPerCategory: 3,
  setupDone: false,
};
