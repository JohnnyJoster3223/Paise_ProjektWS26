import { useMemo } from 'react';
import { rankTasks } from '@/domain/priority/calculatePriority';
import { clipWindowsToNow } from '@/domain/scheduling/clipWindowsToNow';
import { viewDailySchedule } from '@/domain/scheduling/viewDailySchedule';
import { toCalendarDate, type CalendarDate } from '@/domain/time/calendarDate';
import { calendarWeekDates } from '@/domain/time/calendarWeek';
import { usePlanContext } from './usePlan';

export function useWeeklyScheduleView(selectedDate: CalendarDate) {
  const { records, clock } = usePlanContext('useWeeklyScheduleView');

  return useMemo(() => {
    const now = clock();
    const days = calendarWeekDates(selectedDate).map((date) => ({
      date,
      schedule: viewDailySchedule(records, date, now),
    }));
    const today = toCalendarDate(now);
    const currentSchedules = records.schedules.filter(({ date }) => date >= today);
    const scheduledIds = new Set(
      currentSchedules.flatMap(({ scheduledTasks }) => scheduledTasks.map(({ taskId }) => taskId)),
    );
    const unscheduledTasks = rankTasks(records.tasks, now)
      .map(({ task }) => task)
      .filter(({ id }) => !scheduledIds.has(id));
    const hasUpcomingAvailability = records.windows.some(
      (window) => window.date >= today && clipWindowsToNow([window], window.date, now).length > 0,
    );
    return { days, unscheduledTasks, hasUpcomingAvailability };
  }, [records, selectedDate, clock]);
}
