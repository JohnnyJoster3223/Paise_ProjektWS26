import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { findScheduleCandidates } from '@/domain/scheduling/findScheduleCandidates';
import { findNextTask } from '@/domain/scheduling/findNextTask';
import {
  findUnscheduledTasks,
  generateDailySchedule,
} from '@/domain/scheduling/generateDailySchedule';
import {
  isToday as isTodayAt,
  toCalendarDate,
  type CalendarDate,
} from '@/domain/time/calendarDate';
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
type LoadedSchedule =
  { status: 'ready'; schedule: DailyScheduleRecord | undefined } | { status: 'failed' };

/** The schedules storage confirmed, by date; a date without an entry is loading. */
type SchedulesByDate = Partial<Record<CalendarDate, LoadedSchedule>>;

/** Holds the confirmed records in place of the dates' earlier schedules. */
function withConfirmed(
  held: SchedulesByDate,
  confirmed: readonly DailyScheduleRecord[],
): SchedulesByDate {
  if (confirmed.length === 0) return held;
  const next = { ...held };
  for (const schedule of confirmed) {
    next[schedule.date] = { status: 'ready', schedule };
  }
  return next;
}

/** Holds what a read returned, except for dates whose held schedule is already confirmed. */
function withRead(held: SchedulesByDate, read: SchedulesByDate): SchedulesByDate {
  const next = { ...held };
  for (const [date, loaded] of Object.entries(read) as [CalendarDate, LoadedSchedule][]) {
    // A write confirmed while the read was under way is newer than what it read.
    if (next[date]?.status !== 'ready') next[date] = loaded;
  }
  return next;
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
  const { tasks, isReady: tasksReady, updatedSchedules: updatedByTasks } = useTasks();
  const {
    selectedDate,
    windows,
    isReady: windowsReady,
    updatedSchedules: updatedByWindows,
  } = useAvailabilityWindows();
  // Every write here or in the task and availability providers is confirmed
  // into this map, so a held schedule is never older than storage.
  const [schedules, setSchedules] = useState<SchedulesByDate>({});
  // An error belongs to the date it happened on.
  const [failure, setFailure] = useState<{ date: CalendarDate; error: Error } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      scheduleRepository.getByDate(selectedDate),
      // Schedules of past dates reserve nothing, so only today's and later ones are read.
      scheduleRepository.getFromDate(toCalendarDate(clock())),
    ]).then(
      ([schedule, upcomingSchedules]) => {
        if (cancelled) return;
        // The upcoming schedules are held too: they decide which tasks are reserved (§2.3).
        const read: SchedulesByDate = { [selectedDate]: { status: 'ready', schedule } };
        for (const upcoming of upcomingSchedules) {
          read[upcoming.date] = { status: 'ready', schedule: upcoming };
        }
        setSchedules((held) => withRead(held, read));
      },
      () => {
        if (cancelled) return;
        setSchedules((held) => withRead(held, { [selectedDate]: { status: 'failed' } }));
        setFailure({ date: selectedDate, error: new Error(LOAD_FAILED_MESSAGE) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [scheduleRepository, selectedDate, clock]);

  // A task or window change rewrote stored schedules in its own transaction
  // (docs/implementation.md §2.17); hold the new versions as soon as they arrive
  // (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes).
  const [heldUpdates, setHeldUpdates] = useState([updatedByTasks, updatedByWindows]);
  if (heldUpdates[0] !== updatedByTasks || heldUpdates[1] !== updatedByWindows) {
    const arrived = [updatedByTasks, updatedByWindows].filter(
      (updates, index) => updates !== heldUpdates[index],
    );
    setHeldUpdates([updatedByTasks, updatedByWindows]);
    setSchedules((held) => withConfirmed(held, arrived.flat()));
  }

  const current = schedules[selectedDate];
  const isLoading = current === undefined;
  const isReady = current?.status === 'ready';
  const schedule = current?.status === 'ready' ? current.schedule : undefined;
  // Every confirmed schedule held; findScheduleCandidates ignores past dates and the selected one.
  const upcomingSchedules = useMemo(
    () =>
      Object.values(schedules).flatMap((loaded) =>
        loaded?.status === 'ready' && loaded.schedule !== undefined ? [loaded.schedule] : [],
      ),
    [schedules],
  );
  const error = failure?.date === selectedDate ? failure.error : null;

  const generate = useCallback(async (): Promise<GenerateScheduleResult> => {
    if (!isReady || !tasksReady || !windowsReady) {
      // Generating without everything loaded would store a schedule that ignores some of it.
      return { status: 'failed' };
    }
    const now = clock();
    const candidates = findScheduleCandidates(tasks, upcomingSchedules, selectedDate, now);
    const { schedule: generated } = generateDailySchedule(candidates, windows, selectedDate, now);
    try {
      await scheduleRepository.save(generated);
    } catch {
      setFailure({ date: selectedDate, error: new Error(SAVE_FAILED_MESSAGE) });
      return { status: 'failed' };
    }
    setSchedules((held) => withConfirmed(held, [generated]));
    setFailure(null);
    return { status: 'generated' };
  }, [
    isReady,
    tasksReady,
    windowsReady,
    tasks,
    upcomingSchedules,
    windows,
    selectedDate,
    clock,
    scheduleRepository,
  ]);

  const dismissError = useCallback(() => setFailure(null), []);

  const tasksById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);

  const scheduledItems = useMemo<ScheduledItem[]>(() => {
    // Until the tasks are read, every allocation would look like one of a deleted task.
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
    const now = clock();
    const scheduledIds = new Set(schedule.scheduledTasks.map((allocation) => allocation.taskId));
    // A task reserved by another date is not unscheduled here (docs/implementation.md §2.3).
    const candidates = findScheduleCandidates(tasks, upcomingSchedules, selectedDate, now);
    return findUnscheduledTasks(candidates, scheduledIds, windows, now).map(
      ({ taskId, reason }) => ({ task: tasksById.get(taskId)!, reason }),
    );
  }, [
    schedule,
    upcomingSchedules,
    selectedDate,
    tasks,
    tasksById,
    windows,
    tasksReady,
    windowsReady,
    clock,
  ]);

  const isToday = isTodayAt(selectedDate, clock());

  const nextTask = useMemo<ScheduledItem | null>(() => {
    if (!tasksReady) return null;
    const block = findNextTask(schedule, tasks, clock());
    // findNextTask only returns blocks of tasks it was given.
    return block === undefined
      ? null
      : { task: tasksById.get(block.taskId)!, startTime: block.startTime, endTime: block.endTime };
  }, [schedule, tasks, tasksById, tasksReady, clock]);

  const state = useMemo<UseDailyScheduleResult>(
    () => ({
      hasSchedule: schedule !== undefined,
      scheduledItems,
      unscheduledItems,
      isToday,
      nextTask,
      isLoading,
      isReady,
      error,
      generate,
      dismissError,
    }),
    [
      schedule,
      scheduledItems,
      unscheduledItems,
      isToday,
      nextTask,
      isLoading,
      isReady,
      error,
      generate,
      dismissError,
    ],
  );

  return <DailyScheduleContext value={state}>{children}</DailyScheduleContext>;
}
