import { describe, expect, it } from 'vitest';
import { isCalendarDate, isToday, toCalendarDate } from './calendarDate';

describe('toCalendarDate', () => {
  it('gives the local calendar date of an instant as YYYY-MM-DD', () => {
    expect(toCalendarDate(new Date(2026, 11, 3, 9, 30))).toBe('2026-12-03');
  });

  it('uses the local day just before and just after midnight', () => {
    expect(toCalendarDate(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
    expect(toCalendarDate(new Date(2025, 11, 31, 23, 59))).toBe('2025-12-31');
  });
});

describe('isCalendarDate', () => {
  it.each(['2026-12-03', '2028-02-29', '0999-01-01'])('accepts %j', (date) => {
    expect(isCalendarDate(date)).toBe(true);
  });

  it.each(['', '2026-13-01', '2026-02-30', '2027-02-29', '2026-1-5', '03.12.2026', 'today'])(
    'rejects %j',
    (date) => {
      expect(isCalendarDate(date)).toBe(false);
    },
  );
});

describe('isToday', () => {
  const now = new Date(2026, 11, 3, 23, 59);

  it('is true for the local calendar date of now', () => {
    expect(isToday('2026-12-03', now)).toBe(true);
  });

  it('is false for the dates before and after', () => {
    expect(isToday('2026-12-02', now)).toBe(false);
    expect(isToday('2026-12-04', now)).toBe(false);
  });
});
