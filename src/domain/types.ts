import type { ColorKey } from './palette';
import type { WeekKey } from './week';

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
} & ({ status: 'running' } | { status: 'done'; endedAt: string } | { status: 'cancelled'; endedAt: string });
