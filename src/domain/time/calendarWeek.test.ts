import { describe, expect, it } from 'vitest';
import { calendarWeekDates, offsetCalendarDate } from './calendarWeek';

describe('calendar weeks', () => {
  it('starts on Monday, including when a Sunday is selected across a year boundary', () => {
    expect(calendarWeekDates('2027-01-03')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('moves by calendar days across a daylight saving transition', () => {
    expect(offsetCalendarDate('2026-03-29', 1)).toBe('2026-03-30');
    expect(offsetCalendarDate('2026-03-29', -7)).toBe('2026-03-22');
  });
});
