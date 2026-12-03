import { useContext } from 'react';
import { DailyScheduleContext, type UseDailyScheduleResult } from '../context/DailyScheduleContext';

export type {
  GenerateScheduleResult,
  ScheduledItem,
  UnscheduledItem,
  UseDailyScheduleResult,
} from '../context/DailyScheduleContext';

/** The selected date's daily schedule and its actions. Must be used inside a `DailyScheduleProvider`. */
export function useDailySchedule(): UseDailyScheduleResult {
  const state = useContext(DailyScheduleContext);
  if (state === null) {
    throw new Error('useDailySchedule must be used inside a DailyScheduleProvider.');
  }
  return state;
}
