import { describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { findNextTask } from './findNextTask';

// 14:02 local time on 3 December 2026.
const now = new Date(2026, 11, 3, 14, 2);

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

function scheduleOn(date: string, blocks: [taskId: string, startTime: string, endTime: string][]) {
  return {
    date,
    generatedAt: '2026-12-03T08:00:00.000Z',
    scheduledTasks: blocks.map(([taskId, startTime, endTime]) => ({ taskId, startTime, endTime })),
  } satisfies DailyScheduleRecord;
}

const today = scheduleOn('2026-12-03', [
  ['a', '15:00', '16:00'],
  ['b', '16:00', '17:00'],
]);

describe('findNextTask', () => {
  it("is the earliest task in today's schedule", () => {
    expect(findNextTask(today, [task('a'), task('b')], now)).toEqual({
      taskId: 'a',
      startTime: '15:00',
      endTime: '16:00',
    });
  });

  it('skips a completed task', () => {
    const tasks = [task('a', { isCompleted: true }), task('b')];

    expect(findNextTask(today, tasks, now)?.taskId).toBe('b');
  });

  it('is still the earliest unfinished task when its start time has passed', () => {
    const started = scheduleOn('2026-12-03', [
      ['a', '09:00', '10:00'],
      ['b', '16:00', '17:00'],
    ]);

    expect(findNextTask(started, [task('a'), task('b')], now)).toEqual({
      taskId: 'a',
      startTime: '09:00',
      endTime: '10:00',
    });
  });

  it('skips a block whose task no longer exists', () => {
    expect(findNextTask(today, [task('b')], now)?.taskId).toBe('b');
  });

  it('is none when every scheduled task is completed', () => {
    const tasks = [task('a', { isCompleted: true }), task('b', { isCompleted: true })];

    expect(findNextTask(today, tasks, now)).toBeUndefined();
  });

  it('is none when today has no schedule or an empty one', () => {
    expect(findNextTask(undefined, [task('a')], now)).toBeUndefined();
    expect(findNextTask(scheduleOn('2026-12-03', []), [task('a')], now)).toBeUndefined();
  });

  it('is none for the schedule of another date', () => {
    const tomorrow = scheduleOn('2026-12-04', [['a', '09:00', '10:00']]);

    expect(findNextTask(tomorrow, [task('a')], now)).toBeUndefined();
  });
});
