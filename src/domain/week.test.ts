import { describe, expect, it } from 'vitest';
import { dayIndex, daysLeft, isoWeekNumber, nextWeek, prevWeek, weekDates, weekStartOf } from './week';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

describe('weekStartOf', () => {
  it('returns the Monday of a mid-week day', () => {
    expect(weekStartOf(at(2026, 12, 10))).toBe('2026-12-07');
  });
  it('keeps Sunday 23:59 in the week that started on Monday', () => {
    expect(weekStartOf(at(2026, 12, 13, 23, 59))).toBe('2026-12-07');
  });
  it('starts a new week on Monday 00:00', () => {
    expect(weekStartOf(at(2026, 12, 14, 0, 0))).toBe('2026-12-14');
  });
  it('handles the week containing the spring DST change (Sun 2026-03-29 in Berlin)', () => {
    expect(weekStartOf(at(2026, 3, 29, 12))).toBe('2026-03-23');
    expect(weekStartOf(at(2026, 3, 30, 0, 0))).toBe('2026-03-30');
  });
  it('handles the week containing the autumn DST change (Sun 2026-10-25 in Berlin)', () => {
    expect(weekStartOf(at(2026, 10, 25, 23, 59))).toBe('2026-10-19');
    expect(weekStartOf(at(2026, 10, 26, 0, 0))).toBe('2026-10-26');
  });
  it('crosses a year boundary', () => {
    expect(weekStartOf(at(2027, 1, 1))).toBe('2026-12-28');
  });
});

describe('nextWeek / prevWeek', () => {
  it('moves by exactly 7 calendar days across DST', () => {
    expect(nextWeek('2026-03-23')).toBe('2026-03-30');
    expect(prevWeek('2026-03-30')).toBe('2026-03-23');
    expect(nextWeek('2026-12-28')).toBe('2027-01-04');
  });
});

describe('dayIndex and daysLeft', () => {
  it('numbers Monday 0 to Sunday 6', () => {
    expect(dayIndex(at(2026, 12, 7))).toBe(0);
    expect(dayIndex(at(2026, 12, 10))).toBe(3);
    expect(dayIndex(at(2026, 12, 13))).toBe(6);
  });
  it('counts today: Thursday leaves 4 days, Sunday 1, Monday 7', () => {
    expect(daysLeft(at(2026, 12, 10))).toBe(4);
    expect(daysLeft(at(2026, 12, 13))).toBe(1);
    expect(daysLeft(at(2026, 12, 7))).toBe(7);
  });
});

describe('weekDates and isoWeekNumber', () => {
  it('lists the 7 days Monday to Sunday', () => {
    const days = weekDates('2026-12-07');
    expect(days).toHaveLength(7);
    expect(days[0]?.getDate()).toBe(7);
    expect(days[6]?.getDate()).toBe(13);
  });
  it('gives the ISO week number (Dec 7 2026 is week 50, Dec 14 is week 51)', () => {
    expect(isoWeekNumber('2026-12-07')).toBe(50);
    expect(isoWeekNumber('2026-12-14')).toBe(51);
    expect(isoWeekNumber('2026-12-28')).toBe(53);
  });
});
