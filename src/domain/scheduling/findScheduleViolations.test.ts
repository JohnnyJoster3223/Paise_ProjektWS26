import { describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { findScheduleViolations } from './findScheduleViolations';

function task(id: string, durationMinutes: number, isCompleted = false): TaskRecord {
  return {
    id,
    title: id,
    durationMinutes,
    isCompleted,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
  };
}

function scheduleOf(
  ...blocks: [taskId: string, start: string, end: string][]
): DailyScheduleRecord {
  return {
    date: '2026-12-04',
    generatedAt: '2026-12-03T09:00:00.000Z',
    scheduledTasks: blocks.map(([taskId, startTime, endTime]) => ({ taskId, startTime, endTime })),
  };
}

const windows = [
  { startTime: '09:00', endTime: '11:00' },
  { startTime: '10:30', endTime: '12:00' },
  { startTime: '14:00', endTime: '15:00' },
];
const tasks = [task('a', 60), task('b', 30), task('done', 30, true)];

describe('findScheduleViolations', () => {
  it('finds nothing wrong with a valid schedule, including a block across overlapping windows', () => {
    const valid = scheduleOf(['a', '10:30', '11:30'], ['b', '14:00', '14:30']);

    expect(findScheduleViolations(valid, tasks, windows)).toEqual([]);
  });

  it('finds nothing wrong with an empty schedule', () => {
    expect(findScheduleViolations(scheduleOf(), tasks, windows)).toEqual([]);
  });

  it('finds blocks that overlap', () => {
    const overlapping = scheduleOf(['a', '09:00', '10:00'], ['b', '09:45', '10:15']);

    expect(findScheduleViolations(overlapping, tasks, windows)).toEqual([
      'b overlaps the block before it',
    ]);
  });

  it('finds blocks that are not in chronological order', () => {
    const unordered = scheduleOf(['b', '14:00', '14:30'], ['a', '09:00', '10:00']);

    expect(findScheduleViolations(unordered, tasks, windows)).toEqual([
      'a overlaps the block before it',
    ]);
  });

  it('finds a block outside every window, or one that spans a gap between windows', () => {
    const outside = scheduleOf(['a', '12:30', '13:30'], ['b', '14:45', '15:15']);

    expect(findScheduleViolations(outside, tasks, windows)).toEqual([
      'a lies outside the windows',
      'b lies outside the windows',
    ]);
  });

  it('finds a task that is split or cut short, and one placed twice', () => {
    const wrongSize = scheduleOf(
      ['a', '09:00', '09:30'],
      ['b', '10:00', '10:30'],
      ['b', '14:00', '14:30'],
    );

    expect(findScheduleViolations(wrongSize, tasks, windows)).toEqual([
      'a is not one block of its full 60 minutes',
      'b is placed more than once',
    ]);
  });

  it('finds a completed task and a task that does not exist', () => {
    const bad = scheduleOf(['done', '09:00', '09:30'], ['ghost', '10:00', '10:30']);

    expect(findScheduleViolations(bad, tasks, windows)).toEqual([
      'done is completed but placed',
      'ghost is not a known task',
    ]);
  });
});
