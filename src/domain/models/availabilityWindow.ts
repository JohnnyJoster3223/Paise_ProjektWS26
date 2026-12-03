import type { CalendarDate } from '../time/calendarDate';

/** An availability window as stored (ADR-0002); its duration is derived, never stored. */
export interface AvailabilityWindowRecord {
  id: string;
  /** The calendar date the window lies on, `YYYY-MM-DD`. */
  date: CalendarDate;
  /** 24-hour `HH:mm`. */
  startTime: string;
  /** 24-hour `HH:mm`, later than `startTime` on the same day. */
  endTime: string;
}
