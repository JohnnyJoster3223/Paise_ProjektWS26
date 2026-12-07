import { expect } from 'vitest';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord, ScheduledTaskAllocation } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { findScheduleViolations } from '@/domain/scheduling/findScheduleViolations';
import type { PlanRecords } from '@/domain/scheduling/viewDailySchedule';
import type { PlanStorage } from '@/repositories/planStorage';
import { createPlan, type Plan } from '.';

/** 09:00 UTC on 3 December 2026: the local date is 2026-12-03 in every time zone from UTC−9 to UTC+14. */
export const fixedClock = () => new Date('2026-12-03T09:00:00.000Z');
export const NOW = fixedClock().toISOString();

export function task(id: string, extra: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes: 60,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...extra,
  };
}

export function availabilityWindow(
  id: string,
  date: string,
  startTime: string,
  endTime: string,
): AvailabilityWindowRecord {
  return { id, date, startTime, endTime };
}

/** A schedule holding the given allocations, as `[taskId, startTime, endTime]`. */
export function schedule(
  date: string,
  ...allocations: [taskId: string, startTime: string, endTime: string][]
): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-01T08:00:00.000Z',
    scheduledTasks: allocations.map(([taskId, startTime, endTime]): ScheduledTaskAllocation => ({
      taskId,
      startTime,
      endTime,
    })),
  };
}

/** Every stored record, read in one transaction. */
export function readStored(storage: PlanStorage) {
  return storage.transaction(
    async ({ tasks, windows, schedules }) => ({
      tasks: await tasks.getAll(),
      windows: await windows.getAll(),
      schedules: await schedules.getAll(),
    }),
    'read',
  );
}

/** A Plan over `storage`, resolved once its start-up load succeeded, with a count of the notifications since. */
export async function loadedPlanOver(storage: PlanStorage) {
  const plan: Plan = createPlan({ storage, clock: fixedClock });
  await new Promise<void>((resolve, reject) => {
    const unsubscribe = plan.subscribe(() => {
      unsubscribe();
      if (plan.getSnapshot().isReady) resolve();
      else reject(plan.getSnapshot().error);
    });
  });
  const notifications = { count: 0 };
  plan.subscribe(() => notifications.count++);
  return {
    plan,
    notifications,
    held: () => plan.getSnapshot().records,
    stored: () => readStored(storage),
  };
}

/** The date's schedule in `records`, after asserting it passes the schedule invariants. */
export function checkedSchedule(
  records: PlanRecords,
  date: string,
): DailyScheduleRecord | undefined {
  const found = records.schedules.find((held) => held.date === date);
  if (found !== undefined) {
    const windows = records.windows.filter((window) => window.date === date);
    expect(findScheduleViolations(found, records.tasks, windows)).toEqual([]);
  }
  return found;
}
