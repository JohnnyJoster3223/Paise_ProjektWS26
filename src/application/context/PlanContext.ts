import { createContext } from 'react';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { TaskRecord } from '@/domain/models/task';
import type { RankedTask } from '@/domain/priority/calculatePriority';
import type { PlanRecords } from '@/domain/scheduling/viewDailySchedule';
import type { CalendarDate } from '@/domain/time/calendarDate';
import type { Clock } from '../clock';
import type { Plan } from '../plan';

/** The Plan module's operations, as views call them. */
export type PlanOperations = Pick<
  Plan,
  | 'createTask'
  | 'updateTask'
  | 'deleteTask'
  | 'completeTask'
  | 'markTaskUnfinished'
  | 'addWindow'
  | 'removeWindow'
  | 'generate'
  | 'generateWeeklySchedule'
  | 'dismissError'
>;

export interface UsePlanResult extends PlanOperations {
  /** Every task as storage last confirmed it, oldest first. */
  tasks: readonly TaskRecord[];
  /** The unfinished tasks in priority order with their breakdown, ranked at the provider's clock. */
  rankedTasks: RankedTask[];
  /** The completed tasks, oldest first; they are never ranked. */
  completedTasks: TaskRecord[];
  /** Each date's availability windows, earliest start first; a date without windows is absent. */
  windowsByDate: ReadonlyMap<CalendarDate, readonly AvailabilityWindowRecord[]>;
  /** True until the start-up load succeeded or failed. */
  isLoading: boolean;
  /** True once the start-up load succeeded; every operation is refused until then. */
  isReady: boolean;
  /** The last storage failure, with a user-facing message; null when none. */
  error: Error | null;
  /** The clock's calendar date when the provider mounted (docs/implementation.md §2.18). */
  today: CalendarDate;
}

export interface PlanContextValue {
  state: UsePlanResult;
  /** The held records and the clock, for `useDailyScheduleView`. */
  records: PlanRecords;
  clock: Clock;
}

export const PlanContext = createContext<PlanContextValue | null>(null);
