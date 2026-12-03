/** A calendar date as `YYYY-MM-DD`, the key that availability windows and daily schedules are stored under. */
export type CalendarDate = string;

/** The local calendar date of an instant. */
export function toCalendarDate(instant: Date): CalendarDate {
  const year = String(instant.getFullYear()).padStart(4, '0');
  const month = String(instant.getMonth() + 1).padStart(2, '0');
  const day = String(instant.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** True when the date is the local calendar date of `now`. */
export function isToday(date: CalendarDate, now: Date): boolean {
  return date === toCalendarDate(now);
}

/** True when the text is a `YYYY-MM-DD` date that exists in the calendar. */
export function isCalendarDate(text: string): text is CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(2000, month - 1, day);
  date.setFullYear(year, month - 1, day);
  // Rolled-over dates (2026-02-30) come out as another day.
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
