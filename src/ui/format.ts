import { weekDates } from '../domain/week';
import type { WeekKey } from '../domain/types';

const pad = (n: number) => String(n).padStart(2, '0');

export function clockText(totalSec: number): string {
  const abs = Math.abs(totalSec);
  return `${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function weekRange(weekStart: WeekKey): string {
  const days = weekDates(weekStart);
  const first = days[0];
  const last = days[6];
  if (!first || !last) return '';
  const month = new Intl.DateTimeFormat('en', { month: 'short' });
  return first.getMonth() === last.getMonth()
    ? `${month.format(first)} ${first.getDate()} – ${last.getDate()}`
    : `${month.format(first)} ${first.getDate()} – ${month.format(last)} ${last.getDate()}`;
}

export const catColor = (color: string) => `var(--cat-${color})`;
