import type { CalendarDate } from '../time/calendarDate';

/** A task's block in a daily schedule, as stored (ADR-0002). */
export interface ScheduledTaskAllocation {
  taskId: string;
  /** 24-hour `HH:mm`. */
  startTime: string;
  /** 24-hour `HH:mm`, later than `startTime`. */
  endTime: string;
}

/** The daily schedule of one date as stored: one record per date (ADR-0002). */
export interface DailyScheduleRecord {
  /** The calendar date the schedule is for, `YYYY-MM-DD`. */
  date: CalendarDate;
  /** ISO 8601 UTC. */
  generatedAt: string;
  /** Chronologically ordered and non-overlapping. */
  scheduledTasks: ScheduledTaskAllocation[];
}
