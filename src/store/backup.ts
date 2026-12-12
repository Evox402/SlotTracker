import { weekStartOf } from '../domain/week';
import { strings } from '../strings';
import {
  COLOR_KEYS,
  LENGTH_STEP_MIN,
  MAX_ITEMS,
  MAX_LENGTH_MIN,
  MAX_MAX_PER_CATEGORY,
  MIN_MAX_PER_CATEGORY,
  MIN_LENGTH_MIN,
  type Category,
  type Settings,
  type SlotRecord,
  type WeekPlan,
} from '../domain/types';

export const APP_ID = 'slottracker';
export const SCHEMA = 1;

export interface BackupData {
  settings: Settings;
  categories: Category[];
  plans: WeekPlan[];
  slots: SlotRecord[];
}

/** Why a file was refused: a plain sentence for the user, and the technical part for support. */
export interface ImportError {
  message: string;
  detail?: string;
}
export type Result = { ok: true } | { ok: false; error: ImportError };
type Parsed = { ok: true; data: BackupData } | { ok: false; error: ImportError };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isTime = (v: unknown): v is string => isStr(v) && !Number.isNaN(Date.parse(v));
const WEEK_KEY = /^\d{4}-\d{2}-\d{2}$/;
/** A real Monday, written as YYYY-MM-DD. */
const isWeekKey = (v: unknown): v is string => {
  if (typeof v !== 'string' || !WEEK_KEY.test(v)) return false;
  const [y = 0, m = 0, d = 0] = v.split('-').map(Number);
  return weekStartOf(new Date(y, m - 1, d)) === v;
};

class Invalid extends Error {
  constructor(
    detail: string,
    readonly userMessage: string,
  ) {
    super(detail);
  }
}
const fail = (detail: string, userMessage: string = strings.backup.damaged): never => {
  throw new Invalid(detail, userMessage);
};

export function serialise(data: BackupData, exportedAt: string): string {
  return JSON.stringify({ app: APP_ID, schema: SCHEMA, exportedAt, ...data }, null, 2);
}

function settingsOf(v: unknown): Settings {
  if (!isObj(v)) return fail('The file has no settings.');
  const { defaultLengthMin: len, maxPerCategory: max, setupDone } = v;
  if (!isInt(len) || len < MIN_LENGTH_MIN || len > MAX_LENGTH_MIN || len % LENGTH_STEP_MIN !== 0) {
    return fail(`The default slot length must be ${MIN_LENGTH_MIN}–${MAX_LENGTH_MIN} minutes in ${LENGTH_STEP_MIN}-minute steps.`);
  }
  if (!isInt(max) || max < MIN_MAX_PER_CATEGORY || max > MAX_MAX_PER_CATEGORY) return fail(`The max slots per category must be ${MIN_MAX_PER_CATEGORY}–${MAX_MAX_PER_CATEGORY}.`);
  if (typeof setupDone !== 'boolean') return fail('The settings are missing "setupDone".');
  return { id: 'settings', defaultLengthMin: len, maxPerCategory: max, setupDone };
}

function categoriesOf(v: unknown): Category[] {
  if (!Array.isArray(v)) return fail('The file has no list of categories.');
  const ids = new Set<string>();
  return v.map((raw: unknown, i) => {
    const where = `Category ${i + 1}`;
    if (!isObj(raw) || !isStr(raw.id) || !isStr(raw.name)) return fail(`${where} needs an id and a name.`);
    if (ids.has(raw.id)) return fail(`${where} repeats the id ${raw.id}.`);
    ids.add(raw.id);
    if (!COLOR_KEYS.some((c) => c === raw.color)) return fail(`${where} has an unknown colour.`);
    if (!Array.isArray(raw.items) || !raw.items.every((x) => typeof x === 'string')) return fail(`${where} has invalid items.`);
    if (raw.items.length > MAX_ITEMS) return fail(`${where} has more than ${MAX_ITEMS} items.`);
    if (!isInt(raw.order)) return fail(`${where} has no order.`);
    if (raw.archivedAt !== undefined && !isTime(raw.archivedAt)) return fail(`${where} has an invalid archive date.`);
    const category: Category = { id: raw.id, name: raw.name, color: raw.color as Category['color'], items: raw.items as string[], order: raw.order };
    if (raw.archivedAt !== undefined) category.archivedAt = raw.archivedAt as string;
    return category;
  });
}

function countsOf(v: unknown, where: string, known: Set<string>, max = Infinity): Record<string, number> {
  if (!isObj(v)) return fail(`${where} is missing.`);
  for (const [id, n] of Object.entries(v)) {
    if (!known.has(id)) return fail(`${where} refers to an unknown category (${id}).`, strings.backup.brokenPlan);
    if (!isInt(n) || n < 0) return fail(`${where} has an invalid count for ${id}.`);
    if (n > max) return fail(`${where} has more than ${max} slots for ${id}.`);
  }
  return v as Record<string, number>;
}

function plansOf(v: unknown, known: Set<string>, max: number): WeekPlan[] {
  if (!Array.isArray(v)) return fail('The file has no list of plans.');
  const weeks = new Set<string>();
  return v.map((raw: unknown) => {
    if (!isObj(raw) || !isWeekKey(raw.weekStart)) return fail('A plan has no valid week.');
    if (weeks.has(raw.weekStart)) return fail(`The plan for ${raw.weekStart} appears twice.`);
    weeks.add(raw.weekStart);
    return {
      weekStart: raw.weekStart,
      allocations: countsOf(raw.allocations, `The plan for ${raw.weekStart}`, known, max),
      bonus: countsOf(raw.bonus, `The bonus slots of ${raw.weekStart}`, known),
    };
  });
}

function slotsOf(v: unknown, known: Set<string>): SlotRecord[] {
  if (!Array.isArray(v)) return fail('The file has no list of slots.');
  const ids = new Set<string>();
  let running = 0;
  const slots = v.map((raw: unknown, i) => {
    const where = `Slot ${i + 1}`;
    if (!isObj(raw) || !isStr(raw.id) || !isStr(raw.categoryId)) return fail(`${where} needs an id and a category.`);
    if (ids.has(raw.id)) return fail(`${where} repeats the id ${raw.id}.`);
    ids.add(raw.id);
    if (!known.has(raw.categoryId)) return fail(`${where} refers to an unknown category.`, strings.backup.brokenSlot);
    if (!isWeekKey(raw.weekStart)) return fail(`${where} has no valid week.`);
    if (!isTime(raw.startedAt)) return fail(`${where} has no valid start time.`);
    if (!isInt(raw.lengthMin) || raw.lengthMin < MIN_LENGTH_MIN || raw.lengthMin > MAX_LENGTH_MIN) return fail(`${where} has an invalid length.`);
    const base = { id: raw.id, categoryId: raw.categoryId, weekStart: raw.weekStart, startedAt: raw.startedAt, lengthMin: raw.lengthMin };
    if (raw.status === 'running') {
      running += 1;
      return { ...base, status: 'running' } as SlotRecord;
    }
    if (raw.status !== 'done' && raw.status !== 'cancelled') return fail(`${where} has an unknown status.`);
    if (!isTime(raw.endedAt)) return fail(`${where} has status ${raw.status} but no valid endedAt.`);
    return { ...base, status: raw.status, endedAt: raw.endedAt } as SlotRecord;
  });
  if (running > 1) return fail('More than one slot is marked as running.');
  return slots;
}

/** Checks a whole backup file (app, schema, shapes, references). Nothing is applied here. */
export function parseBackup(text: string): Parsed {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, error: { message: strings.backup.notJson } };
  }
  try {
    if (!isObj(file) || file.app !== APP_ID) return { ok: false, error: { message: strings.backup.wrongApp } };
    if (file.schema !== SCHEMA) {
      return { ok: false, error: { message: strings.backup.unknownSchema, detail: `version ${String(file.schema)}, expected ${SCHEMA}` } };
    }
    if (!isTime(file.exportedAt)) return fail('The file has no valid exportedAt time.');
    const settings = settingsOf(file.settings);
    const categories = categoriesOf(file.categories);
    const known = new Set(categories.map((c) => c.id));
    return { ok: true, data: { settings, categories, plans: plansOf(file.plans, known, settings.maxPerCategory), slots: slotsOf(file.slots, known) } };
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: { message: error.userMessage, detail: error.message } };
    throw error;
  }
}
