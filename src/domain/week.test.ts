import { describe, expect, it } from 'vitest';
import { weekStartOf } from './week';

describe('weekStartOf', () => {
  it('returns the same Monday for a Monday', () => {
    expect(weekStartOf(new Date(2026, 5, 1, 0, 0))).toBe('2026-06-01');
  });

  it('returns the previous Monday for a Wednesday', () => {
    expect(weekStartOf(new Date(2026, 5, 3, 12, 0))).toBe('2026-06-01');
  });

  it('keeps Sunday 23:59 in the week that started the Monday before', () => {
    expect(weekStartOf(new Date(2026, 5, 7, 23, 59))).toBe('2026-06-01');
  });

  it('crosses a year boundary', () => {
    // Fri 2027-01-01 belongs to the week of Mon 2026-12-28
    expect(weekStartOf(new Date(2027, 0, 1, 9, 0))).toBe('2026-12-28');
  });

  it('handles the spring-forward week (Europe/Berlin, Sun 2026-03-29 has 23 h)', () => {
    expect(weekStartOf(new Date(2026, 2, 29, 23, 30))).toBe('2026-03-23');
    expect(weekStartOf(new Date(2026, 2, 30, 0, 30))).toBe('2026-03-30');
  });

  it('handles the fall-back week (Europe/Berlin, Sun 2026-10-25 has 25 h)', () => {
    expect(weekStartOf(new Date(2026, 9, 25, 23, 30))).toBe('2026-10-19');
    expect(weekStartOf(new Date(2026, 9, 26, 0, 30))).toBe('2026-10-26');
  });
});
