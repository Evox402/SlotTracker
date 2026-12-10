export type WeekKey = string; // 'YYYY-MM-DD', the Monday of the week

const pad = (n: number) => String(n).padStart(2, '0');

export function weekStartOf(date: Date): WeekKey {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  // Calendar arithmetic on local date parts, never on milliseconds, so DST can't shift the day.
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday);
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}

/** Days left in the week including today: Monday 7 … Sunday 1. */
export function daysLeft(now: Date): number {
  return 7 - ((now.getDay() + 6) % 7);
}

/** First and last calendar day (local dates) of a week. */
export function weekRange(key: WeekKey): { start: Date; end: Date } {
  const [y, m, d] = key.split('-').map(Number);
  return { start: new Date(y, m - 1, d), end: new Date(y, m - 1, d + 6) };
}

/** Monday 0 … Sunday 6 (local time). */
export function dayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}
