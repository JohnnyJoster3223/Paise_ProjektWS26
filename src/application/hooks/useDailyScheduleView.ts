import { useMemo } from 'react';
import { viewDailySchedule, type DailyScheduleView } from '@/domain/scheduling/viewDailySchedule';
import type { CalendarDate } from '@/domain/time/calendarDate';
import { usePlanContext } from './usePlan';

export type {
  DailyScheduleView,
  ScheduledItem,
  UnscheduledItem,
} from '@/domain/scheduling/viewDailySchedule';

/**
 * What the Plan view shows for `date`, derived from the held records at the
 * provider's clock. Memoised on the records, the date and the clock, so
 * switching dates needs no read and a confirmed write shows at once.
 */
export function useDailyScheduleView(date: CalendarDate): DailyScheduleView {
  const { records, clock } = usePlanContext('useDailyScheduleView');
  return useMemo(() => viewDailySchedule(records, date, clock()), [records, date, clock]);
}
