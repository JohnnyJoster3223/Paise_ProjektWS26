import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { viewDailySchedule, type DailyScheduleView, type PlanRecords } from './viewDailySchedule';

// 14:02 local time on Thursday 3 December 2026.
const now = new Date(2026, 11, 3, 14, 2);
const today = '2026-12-03';
const tomorrow = '2026-12-04';
const yesterday = '2026-12-02';

function task(id: string, overrides: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes: 60,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

function window(date: string, startTime: string, endTime: string): AvailabilityWindowRecord {
  return { id: `${date} ${startTime}`, date, startTime, endTime };
}

function scheduleOn(
  date: string,
  blocks: [taskId: string, startTime: string, endTime: string][],
): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-01T08:00:00.000Z',
    scheduledTasks: blocks.map(([taskId, startTime, endTime]) => ({ taskId, startTime, endTime })),
  };
}

function records(overrides: Partial<PlanRecords>): PlanRecords {
  return { tasks: [], windows: [], schedules: [], ...overrides };
}

/** `id start-end` for each scheduled item, to read a view at a glance. */
function scheduled(view: DailyScheduleView) {
  return view.scheduledItems.map(
    ({ task, startTime, endTime }) => `${task.id} ${startTime}-${endTime}`,
  );
}

/** `id reason` for each unscheduled item, in the order shown. */
function unscheduled(view: DailyScheduleView) {
  return view.unscheduledItems.map(({ task, reason }) => `${task.id} ${reason}`);
}

describe('viewDailySchedule', () => {
  describe('scheduled items', () => {
    it("joins each of the date's allocations with its task, in time order", () => {
      const a = task('a', { title: 'Write report' });
      const b = task('b');
      const view = viewDailySchedule(
        records({
          tasks: [a, b],
          windows: [window(tomorrow, '09:00', '12:00')],
          schedules: [
            scheduleOn(tomorrow, [
              ['b', '09:00', '10:00'],
              ['a', '10:00', '11:00'],
            ]),
          ],
        }),
        tomorrow,
        now,
      );

      expect(view.hasSchedule).toBe(true);
      expect(scheduled(view)).toEqual(['b 09:00-10:00', 'a 10:00-11:00']);
      expect(view.scheduledItems[1]?.task).toBe(a);
    });

    it('drops the allocation of a task that no longer exists', () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('b')],
          schedules: [
            scheduleOn(tomorrow, [
              ['a', '09:00', '10:00'],
              ['b', '10:00', '11:00'],
            ]),
          ],
        }),
        tomorrow,
        now,
      );

      expect(scheduled(view)).toEqual(['b 10:00-11:00']);
    });

    it("shows only the date's own schedule", () => {
      const view = viewDailySchedule(
        records({ tasks: [task('a')], schedules: [scheduleOn(today, [['a', '15:00', '16:00']])] }),
        tomorrow,
        now,
      );

      expect(view.hasSchedule).toBe(false);
      expect(view.scheduledItems).toEqual([]);
    });
  });

  describe('unscheduled tasks', () => {
    it('lists the unfinished tasks missing from the schedule in priority order, with the reason', () => {
      const view = viewDailySchedule(
        records({
          tasks: [
            task('placed'),
            task('low', { importance: 'LOW' }),
            task('high', { importance: 'HIGH' }),
            task('done', { isCompleted: true }),
          ],
          windows: [window(tomorrow, '09:00', '10:00')],
          schedules: [scheduleOn(tomorrow, [['placed', '09:00', '10:00']])],
        }),
        tomorrow,
        now,
      );

      expect(unscheduled(view)).toEqual([
        'high EXCEEDS_REMAINING_CAPACITY',
        'low EXCEEDS_REMAINING_CAPACITY',
      ]);
    });

    it("leaves out a task reserved by today's or a later date's schedule, but not by a past one", () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('today'), task('later'), task('past')],
          windows: [window(tomorrow, '09:00', '10:00')],
          schedules: [
            scheduleOn(tomorrow, []),
            scheduleOn(today, [['today', '15:00', '16:00']]),
            scheduleOn('2026-12-10', [['later', '09:00', '10:00']]),
            scheduleOn(yesterday, [['past', '09:00', '10:00']]),
          ],
        }),
        tomorrow,
        now,
      );

      expect(unscheduled(view)).toEqual(['past EXCEEDS_REMAINING_CAPACITY']);
    });

    it("does not let the date's own schedule reserve its tasks", () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('a'), task('b')],
          windows: [window(today, '15:00', '16:00')],
          schedules: [scheduleOn(today, [['a', '15:00', '16:00']])],
        }),
        today,
        now,
      );

      expect(scheduled(view)).toEqual(['a 15:00-16:00']);
      expect(unscheduled(view)).toEqual(['b EXCEEDS_REMAINING_CAPACITY']);
    });

    it('gives NO_WINDOWS_AVAILABLE when the date has no window, judged by its own windows only', () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('a')],
          windows: [window(today, '15:00', '18:00')],
          schedules: [scheduleOn(tomorrow, [])],
        }),
        tomorrow,
        now,
      );

      expect(unscheduled(view)).toEqual(['a NO_WINDOWS_AVAILABLE']);
    });

    it('gives EXCEEDS_REMAINING_CAPACITY when today has windows but no time left in them', () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('a')],
          windows: [window(today, '09:00', '12:00')],
          schedules: [scheduleOn(today, [])],
        }),
        today,
        now,
      );

      expect(unscheduled(view)).toEqual(['a EXCEEDS_REMAINING_CAPACITY']);
    });

    it('is empty while the date has no schedule', () => {
      const view = viewDailySchedule(
        records({ tasks: [task('a')], windows: [window(tomorrow, '09:00', '10:00')] }),
        tomorrow,
        now,
      );

      expect(view.unscheduledItems).toEqual([]);
    });
  });

  describe('the Next Task', () => {
    it("is today's earliest unfinished block, kept after its start time has passed", () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('a', { isCompleted: true }), task('b'), task('c')],
          schedules: [
            scheduleOn(today, [
              ['a', '08:00', '09:00'],
              ['b', '09:00', '10:00'],
              ['c', '15:00', '16:00'],
            ]),
          ],
        }),
        today,
        now,
      );

      expect(view.isToday).toBe(true);
      expect(view.nextTask).toEqual({ task: task('b'), startTime: '09:00', endTime: '10:00' });
    });

    it('is none on another date', () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('a')],
          schedules: [scheduleOn(tomorrow, [['a', '09:00', '10:00']])],
        }),
        tomorrow,
        now,
      );

      expect(view.isToday).toBe(false);
      expect(view.nextTask).toBeNull();
    });

    it('skips the block of a task that no longer exists', () => {
      const view = viewDailySchedule(
        records({
          tasks: [task('b')],
          schedules: [
            scheduleOn(today, [
              ['a', '15:00', '16:00'],
              ['b', '16:00', '17:00'],
            ]),
          ],
        }),
        today,
        now,
      );

      expect(view.nextTask?.task.id).toBe('b');
    });
  });

  describe('one moment in time', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('takes today, the reservations, the reasons and the Next Task from `now`, not the system clock', () => {
      // The system clock says it is still 1 December.
      vi.useFakeTimers({ now: new Date(2026, 11, 1, 8, 0) });

      const view = viewDailySchedule(
        records({
          tasks: [task('a'), task('b'), task('c')],
          windows: [window(today, '15:00', '16:00')],
          schedules: [
            scheduleOn(today, [['a', '15:00', '16:00']]),
            // Past from `now`, so it reserves nothing; upcoming by the system clock.
            scheduleOn(yesterday, [['b', '09:00', '10:00']]),
          ],
        }),
        today,
        now,
      );

      expect(view.isToday).toBe(true);
      expect(view.nextTask?.task.id).toBe('a');
      expect(unscheduled(view)).toEqual([
        'b EXCEEDS_REMAINING_CAPACITY',
        'c EXCEEDS_REMAINING_CAPACITY',
      ]);
    });
  });
});
