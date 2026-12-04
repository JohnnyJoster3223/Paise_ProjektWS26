import { describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { findScheduleViolations } from './findScheduleViolations';
import {
  removeTaskFromSchedules,
  schedulesAfterTaskEdit,
  scheduleAfterWindowRemoval,
} from './scheduleConsistency';

function task(
  id: string,
  durationMinutes: number,
  overrides: Partial<TaskRecord> = {},
): TaskRecord {
  return {
    id,
    title: id,
    durationMinutes,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

function scheduleOf(
  date: string,
  ...blocks: [taskId: string, start: string, end: string][]
): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-03T09:00:00.000Z',
    scheduledTasks: blocks.map(([taskId, startTime, endTime]) => ({ taskId, startTime, endTime })),
  };
}

const a = task('a', 60);
const b = task('b', 30);
const c = task('c', 30);
const tasks = [a, b, c];
const allDay = [{ startTime: '08:00', endTime: '18:00' }];

const thursday = scheduleOf('2026-12-03', ['a', '09:00', '10:00'], ['b', '10:00', '10:30']);
const friday = scheduleOf('2026-12-04', ['c', '09:00', '09:30'], ['a', '09:30', '10:30']);
const saturday = scheduleOf('2026-12-05', ['b', '09:00', '09:30']);

describe('removeTaskFromSchedules', () => {
  it('returns every schedule that holds the task, without its allocation', () => {
    const changed = removeTaskFromSchedules([thursday, friday, saturday], 'a');

    expect(changed).toEqual([
      scheduleOf('2026-12-03', ['b', '10:00', '10:30']),
      scheduleOf('2026-12-04', ['c', '09:00', '09:30']),
    ]);
    const remaining = tasks.filter((t) => t.id !== 'a');
    for (const schedule of changed) {
      expect(findScheduleViolations(schedule, remaining, allDay)).toEqual([]);
    }
  });

  it('changes nothing when no schedule holds the task', () => {
    expect(removeTaskFromSchedules([thursday, saturday], 'c')).toEqual([]);
  });

  it('leaves the schedules it was given as they were', () => {
    const before = structuredClone(thursday);

    removeTaskFromSchedules([thursday], 'a');

    expect(thursday).toEqual(before);
  });
});

describe('schedulesAfterTaskEdit', () => {
  it('takes a task whose duration changed out of every schedule holding it', () => {
    const longer = { ...a, durationMinutes: 90 };

    const changed = schedulesAfterTaskEdit([thursday, friday, saturday], a, longer);

    expect(changed).toEqual([
      scheduleOf('2026-12-03', ['b', '10:00', '10:30']),
      scheduleOf('2026-12-04', ['c', '09:00', '09:30']),
    ]);
    for (const schedule of changed) {
      expect(findScheduleViolations(schedule, [longer, b, c], allDay)).toEqual([]);
    }
  });

  it('changes no schedule when title, description, deadline or importance change', () => {
    const edited = {
      ...a,
      title: 'Renamed',
      description: 'New details',
      deadline: '2026-12-10T22:59:59.999Z',
      importance: 'HIGH' as const,
      updatedAt: '2026-12-03T10:00:00.000Z',
    };

    expect(schedulesAfterTaskEdit([thursday, friday], a, edited)).toEqual([]);
  });

  it('changes no schedule when the task is completed or marked unfinished again', () => {
    const completed = { ...a, isCompleted: true };

    expect(schedulesAfterTaskEdit([thursday], a, completed)).toEqual([]);
    expect(schedulesAfterTaskEdit([thursday], completed, a)).toEqual([]);
  });
});

describe('scheduleAfterWindowRemoval', () => {
  const morning = { startTime: '09:00', endTime: '11:00' };
  const afternoon = { startTime: '14:00', endTime: '16:00' };
  const planned = scheduleOf(
    '2026-12-03',
    ['a', '09:00', '10:00'],
    ['b', '10:00', '10:30'],
    ['c', '14:00', '14:30'],
  );

  it('removes the allocations that lay inside the removed window', () => {
    const changed = scheduleAfterWindowRemoval(planned, [afternoon]);

    expect(changed).toEqual([scheduleOf('2026-12-03', ['c', '14:00', '14:30'])]);
    expect(findScheduleViolations(changed[0], tasks, [afternoon])).toEqual([]);
  });

  it('keeps an allocation that another remaining window still covers', () => {
    const overlapping = { startTime: '08:30', endTime: '10:15' };

    const changed = scheduleAfterWindowRemoval(planned, [overlapping, afternoon]);

    expect(changed).toEqual([
      scheduleOf('2026-12-03', ['a', '09:00', '10:00'], ['c', '14:00', '14:30']),
    ]);
    expect(findScheduleViolations(changed[0], tasks, [overlapping, afternoon])).toEqual([]);
  });

  it('removes an allocation that spanned the removed window and a window touching it', () => {
    const early = { startTime: '08:00', endTime: '09:30' };
    const late = { startTime: '09:30', endTime: '10:30' };
    const across = scheduleOf('2026-12-03', ['a', '09:00', '10:00']);

    expect(scheduleAfterWindowRemoval(across, [late])).toEqual([scheduleOf('2026-12-03')]);
    expect(scheduleAfterWindowRemoval(across, [early, late])).toEqual([]);
  });

  it('changes nothing when no allocation lay inside the removed window', () => {
    expect(scheduleAfterWindowRemoval(planned, [morning, afternoon])).toEqual([]);
  });

  it('changes nothing when the date has no schedule', () => {
    expect(scheduleAfterWindowRemoval(undefined, [afternoon])).toEqual([]);
  });
});
