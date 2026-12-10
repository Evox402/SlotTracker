export type WeekKey = string; // 'YYYY-MM-DD', the Monday of the week

const pad = (n: number) => String(n).padStart(2, '0');

export function weekStartOf(date: Date): WeekKey {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  // Calendar arithmetic on local date parts, never on milliseconds, so DST can't shift the day.
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday);
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
}
