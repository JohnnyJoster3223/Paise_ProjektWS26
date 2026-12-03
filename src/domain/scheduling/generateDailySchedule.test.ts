import { describe, expect, it } from 'vitest';
import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { TaskRecord } from '../models/task';
import { generateDailySchedule, type ScheduleResult } from './generateDailySchedule';
import { normalizeWindows } from './normalizeWindows';
import { toMinutes } from './timeOfDay';

// 09:00 local time on 3 December 2026.
const now = new Date(2026, 11, 3, 9, 0);
const date = '2026-12-04';

function task(
  id: string,
  durationMinutes: number,
  overrides: Partial<TaskRecord> = {},
): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

function window(startTime: string, endTime: string, id = `${startTime}-${endTime}`) {
  return { id, date, startTime, endTime } satisfies AvailabilityWindowRecord;
}

/** The invariants every produced schedule must keep (FR-DP-05), whatever the input. */
function expectInvariants(
  result: ScheduleResult,
  tasks: TaskRecord[],
  windows: AvailabilityWindowRecord[],
) {
  const allocations = result.schedule.scheduledTasks;
  const intervals = normalizeWindows(windows);

  // No overlaps, and chronological order.
  allocations.forEach((allocation, index) => {
    expect(toMinutes(allocation.endTime)).toBeGreaterThan(toMinutes(allocation.startTime));
    if (index > 0) {
      expect(toMinutes(allocation.startTime)).toBeGreaterThanOrEqual(
        toMinutes(allocations[index - 1].endTime),
      );
    }
  });

  for (const allocation of allocations) {
    const placed = tasks.find((candidate) => candidate.id === allocation.taskId);
    expect(placed, `allocation for unknown task ${allocation.taskId}`).toBeDefined();
    // Every allocation lies inside one window.
    expect(
      intervals.some(
        (interval) =>
          interval.start <= toMinutes(allocation.startTime) &&
          toMinutes(allocation.endTime) <= interval.end,
      ),
      `${allocation.taskId} lies inside a window`,
    ).toBe(true);
    // One whole block per task: its full duration, never split.
    expect(toMinutes(allocation.endTime) - toMinutes(allocation.startTime)).toBe(
      placed!.durationMinutes,
    );
    // No completed tasks.
    expect(placed!.isCompleted).toBe(false);
  }
  const placedIds = allocations.map((allocation) => allocation.taskId);
  expect(new Set(placedIds).size).toBe(placedIds.length);
}

function schedule(tasks: TaskRecord[], windows: AvailabilityWindowRecord[]) {
  const result = generateDailySchedule(tasks, windows, date, now);
  expectInvariants(result, tasks, windows);
  return result;
}

/** `id start-end` for each allocation, to read a schedule at a glance. */
function describeSchedule(result: ScheduleResult) {
  return result.schedule.scheduledTasks.map(
    (allocation) => `${allocation.taskId} ${allocation.startTime}-${allocation.endTime}`,
  );
}

/** `id: reason` for each unscheduled task, in priority order. */
function describeUnscheduled(result: ScheduleResult) {
  return result.unscheduledTasks.map((entry) => `${entry.taskId}: ${entry.reason}`);
}

describe('generateDailySchedule: placement', () => {
  it('stamps the schedule with the date and the time it was generated', () => {
    const result = schedule([], [window('09:00', '12:00')]);

    expect(result.schedule.date).toBe(date);
    expect(result.schedule.generatedAt).toBe(now.toISOString());
    expect(result.schedule.scheduledTasks).toEqual([]);
  });

  it('places tasks back to back in priority order, starting at the window start', () => {
    const tasks = [
      task('low', 30, { importance: 'LOW' }),
      task('high', 60, { importance: 'HIGH' }),
      task('medium', 45, { importance: 'MEDIUM' }),
    ];

    const result = schedule(tasks, [window('09:00', '12:00')]);

    expect(describeSchedule(result)).toEqual([
      'high 09:00-10:00',
      'medium 10:00-10:45',
      'low 10:45-11:15',
    ]);
  });

  it('puts a task into the earliest window with enough contiguous time left', () => {
    const tasks = [
      task('first', 60, { importance: 'HIGH' }),
      task('second', 90, { importance: 'MEDIUM' }),
      task('third', 30, { importance: 'LOW' }),
    ];

    const result = schedule(tasks, [window('09:00', '10:30'), window('13:00', '15:00')]);

    // `second` (90) does not fit the 30 minutes left in the morning, so it goes
    // to the afternoon; the shorter `third` then still fits the morning.
    expect(describeSchedule(result)).toEqual([
      'first 09:00-10:00',
      'third 10:00-10:30',
      'second 13:00-14:30',
    ]);
  });

  it('treats overlapping and touching windows as one stretch of time', () => {
    const tasks = [task('a', 90, { importance: 'HIGH' }), task('b', 90, { importance: 'LOW' })];

    const result = schedule(tasks, [
      window('09:00', '10:00'),
      window('09:30', '10:30'),
      window('10:30', '12:00'),
    ]);

    expect(describeSchedule(result)).toEqual(['a 09:00-10:30', 'b 10:30-12:00']);
  });

  it('ignores a window that ends before it starts', () => {
    const result = schedule([task('a', 30)], [window('14:00', '12:00'), window('15:00', '16:00')]);

    expect(describeSchedule(result)).toEqual(['a 15:00-15:30']);
  });

  it('lists the allocations chronologically even when a later window was filled first', () => {
    const tasks = [
      task('big', 120, { importance: 'HIGH' }),
      task('small', 30, { importance: 'LOW' }),
    ];

    const result = schedule(tasks, [window('09:00', '10:00'), window('13:00', '16:00')]);

    expect(describeSchedule(result)).toEqual(['small 09:00-09:30', 'big 13:00-15:00']);
  });
});

describe('generateDailySchedule: unscheduled tasks', () => {
  it('leaves a task that fits no window unscheduled, with the reason that capacity ran out', () => {
    const tasks = [
      task('fits', 60, { importance: 'HIGH' }),
      task('too-long', 120, { importance: 'LOW' }),
    ];

    const result = schedule(tasks, [window('09:00', '10:30')]);

    expect(describeSchedule(result)).toEqual(['fits 09:00-10:00']);
    expect(describeUnscheduled(result)).toEqual(['too-long: EXCEEDS_REMAINING_CAPACITY']);
  });

  it('never splits a task across windows', () => {
    const result = schedule(
      [task('long', 90)],
      [window('09:00', '10:00'), window('11:00', '12:00')],
    );

    expect(describeSchedule(result)).toEqual([]);
    expect(describeUnscheduled(result)).toEqual(['long: EXCEEDS_REMAINING_CAPACITY']);
  });

  it('gives the reason that there are no windows when the date has none', () => {
    const result = schedule([task('a', 30), task('b', 45)], []);

    expect(describeSchedule(result)).toEqual([]);
    expect(describeUnscheduled(result)).toEqual([
      'a: NO_WINDOWS_AVAILABLE',
      'b: NO_WINDOWS_AVAILABLE',
    ]);
  });

  it('counts only windows that end after they start as windows', () => {
    const result = schedule([task('a', 30)], [window('12:00', '12:00')]);

    expect(describeUnscheduled(result)).toEqual(['a: NO_WINDOWS_AVAILABLE']);
  });

  it('lists the unscheduled tasks in priority order', () => {
    const tasks = [
      task('low', 60, { importance: 'LOW' }),
      task('high', 60, { importance: 'HIGH' }),
      task('medium', 60, { importance: 'MEDIUM' }),
    ];

    const result = schedule(tasks, [window('09:00', '09:30')]);

    expect(describeUnscheduled(result)).toEqual([
      'high: EXCEEDS_REMAINING_CAPACITY',
      'medium: EXCEEDS_REMAINING_CAPACITY',
      'low: EXCEEDS_REMAINING_CAPACITY',
    ]);
  });

  it('skips a higher-priority task that does not fit but still places a lower one that does', () => {
    const tasks = [
      task('big', 120, { importance: 'HIGH' }),
      task('small', 30, { importance: 'LOW' }),
    ];

    const result = schedule(tasks, [window('09:00', '10:00')]);

    expect(describeSchedule(result)).toEqual(['small 09:00-09:30']);
    expect(describeUnscheduled(result)).toEqual(['big: EXCEEDS_REMAINING_CAPACITY']);
  });
});

describe('generateDailySchedule: which tasks are candidates', () => {
  it('never places completed tasks, and does not list them as unscheduled', () => {
    const tasks = [task('done', 30, { importance: 'HIGH', isCompleted: true }), task('open', 30)];

    const result = schedule(tasks, [window('09:00', '12:00')]);

    expect(describeSchedule(result)).toEqual(['open 09:00-09:30']);
    expect(describeUnscheduled(result)).toEqual([]);
  });

  it('leaves out tasks without any duration', () => {
    const result = schedule([task('empty', 0), task('open', 30)], [window('09:00', '12:00')]);

    expect(describeSchedule(result)).toEqual(['open 09:00-09:30']);
    expect(describeUnscheduled(result)).toEqual([]);
  });

  it('is the same for the same input, however the tasks are ordered', () => {
    const tasks = [task('c', 30), task('a', 30), task('b', 30)];
    const windows = [window('09:00', '12:00')];

    const forwards = describeSchedule(schedule(tasks, windows));
    const backwards = describeSchedule(schedule([...tasks].reverse(), windows));

    expect(backwards).toEqual(forwards);
    expect(forwards).toEqual(['a 09:00-09:30', 'b 09:30-10:00', 'c 10:00-10:30']);
  });
});
