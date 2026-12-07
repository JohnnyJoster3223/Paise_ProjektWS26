import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import { rankTasks } from '@/domain/priority/calculatePriority';
import { toCalendarDate, type CalendarDate } from '@/domain/time/calendarDate';
import type { Plan } from '../plan';
import { PlanContext, type PlanContextValue } from './PlanContext';

interface PlanProviderProps {
  plan: Plan;
  children: ReactNode;
}

/**
 * Puts the Plan module in context (docs/implementation.md §2.18). It re-renders
 * on every change the Plan confirms, and derives the ranked and completed
 * tasks and each date's windows once per change for every view.
 */
export function PlanProvider({ plan, children }: PlanProviderProps) {
  // The Plan's own clock, so ranking, `today` and the daily schedule view read
  // the same time source as its writes (docs/implementation.md §2.7).
  const { clock } = plan;
  const { records, isLoading, isReady, error } = useSyncExternalStore(
    plan.subscribe,
    plan.getSnapshot,
  );
  // Computed once at mount, so the date picker never reads the time (§2.7).
  const [today] = useState(() => toCalendarDate(clock()));

  // Ranked at the provider's clock whenever the tasks change, so a deadline
  // that has come closer raises its task's rank (§2.13).
  const rankedTasks = useMemo(() => rankTasks(records.tasks, clock()), [records.tasks, clock]);
  const completedTasks = useMemo(
    () => records.tasks.filter((task) => task.isCompleted),
    [records.tasks],
  );
  const windowsByDate = useMemo(() => {
    // The held windows are already in date and start order.
    const byDate = new Map<CalendarDate, AvailabilityWindowRecord[]>();
    for (const window of records.windows) {
      byDate.set(window.date, [...(byDate.get(window.date) ?? []), window]);
    }
    return byDate;
  }, [records.windows]);

  const value = useMemo<PlanContextValue>(
    () => ({
      state: {
        tasks: records.tasks,
        rankedTasks,
        completedTasks,
        windowsByDate,
        isLoading,
        isReady,
        error,
        today,
        createTask: plan.createTask,
        updateTask: plan.updateTask,
        deleteTask: plan.deleteTask,
        completeTask: plan.completeTask,
        markTaskUnfinished: plan.markTaskUnfinished,
        addWindow: plan.addWindow,
        removeWindow: plan.removeWindow,
        generate: plan.generate,
        generateWeeklySchedule: plan.generateWeeklySchedule,
        dismissError: plan.dismissError,
      },
      records,
      clock,
    }),
    [
      plan,
      clock,
      records,
      rankedTasks,
      completedTasks,
      windowsByDate,
      isLoading,
      isReady,
      error,
      today,
    ],
  );

  return <PlanContext value={value}>{children}</PlanContext>;
}
