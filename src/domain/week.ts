import type { WeekKey } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

function keyOf(d: Date): WeekKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseKey(key: WeekKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** 0 = Monday … 6 = Sunday, in local time. */
export function dayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function weekStartOf(date: Date): WeekKey {
  return keyOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() - dayIndex(date)));
}

function shiftWeek(key: WeekKey, weeks: number): WeekKey {
  const d = parseKey(key);
  return keyOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * weeks));
}

export const nextWeek = (key: WeekKey): WeekKey => shiftWeek(key, 1);
export const prevWeek = (key: WeekKey): WeekKey => shiftWeek(key, -1);

/** Days left in the week including today: 1 (Sunday) … 7 (Monday). */
export function daysLeft(now: Date): number {
  return 7 - dayIndex(now);
}

export function isSunday(now: Date): boolean {
  return dayIndex(now) === 6;
}

/** The seven local dates of a week, Monday first. */
export function weekDates(key: WeekKey): Date[] {
  const start = parseKey(key);
  return Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

/** ISO 8601 week number of the week that starts on `key`. */
export function isoWeekNumber(key: WeekKey): number {
  const monday = parseKey(key);
  const thursday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 3);
  const jan1 = new Date(thursday.getFullYear(), 0, 1);
  const dayOfYear = Math.round((Date.UTC(thursday.getFullYear(), thursday.getMonth(), thursday.getDate()) - Date.UTC(jan1.getFullYear(), 0, 1)) / 86_400_000);
  return Math.floor(dayOfYear / 7) + 1;
}

/** Local calendar day of an ISO timestamp, as a day index within `weekStart`'s week, or null when outside it. */
export function dayIndexInWeek(iso: string, weekStart: WeekKey): number | null {
  const d = new Date(iso);
  return weekStartOf(d) === weekStart ? dayIndex(d) : null;
}
