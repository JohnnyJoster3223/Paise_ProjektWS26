import { toCalendarDate, type CalendarDate } from './calendarDate';

export function calendarDateAtNoon(date: CalendarDate): Date {
  return new Date(`${date}T12:00:00`);
}

export function offsetCalendarDate(date: CalendarDate, days: number): CalendarDate {
  const localDate = calendarDateAtNoon(date);
  localDate.setDate(localDate.getDate() + days);
  return toCalendarDate(localDate);
}

export function calendarWeekDates(date: CalendarDate): CalendarDate[] {
  const weekday = calendarDateAtNoon(date).getDay();
  const monday = offsetCalendarDate(date, -((weekday + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => offsetCalendarDate(monday, index));
}
