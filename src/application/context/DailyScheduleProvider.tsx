import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import {
  findUnscheduledTasks,
  generateDailySchedule,
} from '@/domain/scheduling/generateDailySchedule';
import type { CalendarDate } from '@/domain/time/calendarDate';
import type { DailyScheduleRepository } from '@/repositories/interfaces';
import { systemClock, type Clock } from '../clock';
import { useAvailabilityWindows } from '../hooks/useAvailabilityWindows';
import { useTasks } from '../hooks/useTasks';
import {
  DailyScheduleContext,
  type GenerateScheduleResult,
  type ScheduledItem,
  type UnscheduledItem,
  type UseDailyScheduleResult,
} from './DailyScheduleContext';

const LOAD_FAILED_MESSAGE =
  'The schedule for this date could not be loaded. Reload the page to try again.';
const SAVE_FAILED_MESSAGE =
  'The schedule could not be saved. Your previously saved schedule is unchanged; please try again.';

interface DailyScheduleProviderProps {
  scheduleRepository: DailyScheduleRepository;
  /** Source of the current time; defaults to the system clock (docs/implementation.md §2.7). */
  clock?: Clock;
  children: ReactNode;
}

/** A date's stored schedule, or the failure to read it. */
interface LoadedSchedule {
  date: CalendarDate;
  status: 'ready' | 'failed';
  schedule: DailyScheduleRecord | undefined;
}

/**
 * Holds the selected date's daily schedule as storage last confirmed it, and
 * joins it with the tasks and windows into what the Plan view shows. Updates
 * are pessimistic (ADR-0004): state changes only after the repository
 * resolves, and a rejection leaves the last saved schedule in place and
 * exposes `error` (NFR-04). Must sit inside the tasks and availability providers.
 */
export function DailyScheduleProvider({
  scheduleRepository,
  clock = systemClock,
  children,
}: DailyScheduleProviderProps) {
  const { tasks, isReady: tasksReady } = useTasks();
  const { selectedDate, windows, isReady: windowsReady } = useAvailabilityWindows();
  // Read for another date than the selected one means the selected date is loading.
  const [loaded, setLoaded] = useState<LoadedSchedule | null>(null);
  // An error belongs to the date it happened on.
  const [failure, setFailure] = useState<{ date: CalendarDate; error: Error } | null>(null);

  useEffect(() => {
    let cancelled = false;
    scheduleRepository.getByDate(selectedDate).then(
      (schedule) => {
        if (cancelled) return;
        setLoaded({ date: selectedDate, status: 'ready', schedule });
      },
      () => {
        if (cancelled) return;
        setLoaded({ date: selectedDate, status: 'failed', schedule: undefined });
        setFailure({ date: selectedDate, error: new Error(LOAD_FAILED_MESSAGE) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [scheduleRepository, selectedDate]);

  const current = loaded?.date === selectedDate ? loaded : null;
  const isLoading = current === null;
  const isReady = current?.status === 'ready';
  const schedule = current?.schedule;
  const error = failure?.date === selectedDate ? failure.error : null;

  const generate = useCallback(async (): Promise<GenerateScheduleResult> => {
    if (!isReady || !tasksReady || !windowsReady) {
      // Generating without everything loaded would store a schedule that ignores some of it.
      return { status: 'failed' };
    }
    const { schedule: generated } = generateDailySchedule(tasks, windows, selectedDate, clock());
    try {
      await scheduleRepository.save(generated);
    } catch {
      setFailure({ date: selectedDate, error: new Error(SAVE_FAILED_MESSAGE) });
      return { status: 'failed' };
    }
    // The user may have picked another date while storage answered.
    setLoaded((latest) =>
      latest?.date === generated.date ? { ...latest, schedule: generated } : latest,
    );
    setFailure(null);
    return { status: 'generated' };
  }, [isReady, tasksReady, windowsReady, tasks, windows, selectedDate, clock, scheduleRepository]);

  const dismissError = useCallback(() => setFailure(null), []);

  const tasksById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);

  const scheduledItems = useMemo<ScheduledItem[]>(() => {
    // Until the tasks are read, every block would look like one of a deleted task.
    if (!tasksReady) return [];
    return (schedule?.scheduledTasks ?? []).flatMap((allocation) => {
      const task = tasksById.get(allocation.taskId);
      return task === undefined
        ? []
        : [{ task, startTime: allocation.startTime, endTime: allocation.endTime }];
    });
  }, [schedule, tasksById, tasksReady]);

  const unscheduledItems = useMemo<UnscheduledItem[]>(() => {
    // Without a schedule nothing "did not fit"; without every input the reason would be a guess.
    if (schedule === undefined || !tasksReady || !windowsReady) return [];
    const scheduledIds = new Set(schedule.scheduledTasks.map((allocation) => allocation.taskId));
    return findUnscheduledTasks(tasks, scheduledIds, windows, clock()).map(
      ({ taskId, reason }) => ({ task: tasksById.get(taskId)!, reason }),
    );
  }, [schedule, tasks, tasksById, windows, tasksReady, windowsReady, clock]);

  const state = useMemo<UseDailyScheduleResult>(
    () => ({
      hasSchedule: schedule !== undefined,
      scheduledItems,
      unscheduledItems,
      isLoading,
      isReady,
      error,
      generate,
      dismissError,
    }),
    [schedule, scheduledItems, unscheduledItems, isLoading, isReady, error, generate, dismissError],
  );

  return <DailyScheduleContext value={state}>{children}</DailyScheduleContext>;
}
