import { describe, expect, it } from 'vitest';
import type { AvailabilityWindowRecord } from '../models/availabilityWindow';
import type { DailyScheduleRecord } from '../models/dailySchedule';
import type { TaskRecord } from '../models/task';
import { findScheduleCandidates } from './findScheduleCandidates';
import { findScheduleViolations } from './findScheduleViolations';
import { generateDailySchedule } from './generateDailySchedule';

// 09:00 local time on 3 December 2026, so "today" is 2026-12-03 in every time zone.
const now = new Date(2026, 11, 3, 9, 0);
const yesterday = '2026-12-02';
const today = '2026-12-03';
const tomorrow = '2026-12-04';
const nextWeek = '2026-12-10';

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

function storedSchedule(date: string, ...taskIds: string[]): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-01T08:00:00.000Z',
    scheduledTasks: taskIds.map((taskId, index) => ({
      taskId,
      startTime: `${String(9 + index).padStart(2, '0')}:00`,
      endTime: `${String(10 + index).padStart(2, '0')}:00`,
    })),
  };
}

function candidateIds(
  tasks: TaskRecord[],
  schedules: DailyScheduleRecord[],
  targetDate: string,
): string[] {
  return findScheduleCandidates(tasks, schedules, targetDate, now).map((candidate) => candidate.id);
}

/**
 * Generates the target date's schedule from its candidates, checks the
 * invariants (FR-DP-05), and returns the placed task ids, sorted.
 */
function generateFromCandidates(
  tasks: TaskRecord[],
  schedules: DailyScheduleRecord[],
  targetDate: string,
): string[] {
  const windows: AvailabilityWindowRecord[] = [
    { id: 'day', date: targetDate, startTime: '08:00', endTime: '18:00' },
  ];
  const candidates = findScheduleCandidates(tasks, schedules, targetDate, now);
  const { schedule } = generateDailySchedule(candidates, windows, targetDate, now);
  expect(findScheduleViolations(schedule, tasks, windows)).toEqual([]);
  return schedule.scheduledTasks.map((allocation) => allocation.taskId).sort();
}

describe('findScheduleCandidates', () => {
  it('excludes a task reserved by a future date', () => {
    const tasks = [task('planned'), task('free')];
    const schedules = [storedSchedule(tomorrow, 'planned')];

    expect(candidateIds(tasks, schedules, today)).toEqual(['free']);
    expect(generateFromCandidates(tasks, schedules, today)).toEqual(['free']);
    expect(generateFromCandidates(tasks, schedules, nextWeek)).toEqual(['free']);
  });

  it("excludes a task reserved by today's schedule when planning another date", () => {
    const tasks = [task('today-task'), task('free')];
    const schedules = [storedSchedule(today, 'today-task')];

    expect(candidateIds(tasks, schedules, tomorrow)).toEqual(['free']);
    expect(generateFromCandidates(tasks, schedules, tomorrow)).toEqual(['free']);
  });

  it("lets an unfinished task from a past date's schedule be a candidate again", () => {
    const tasks = [task('left-over'), task('free')];
    const schedules = [storedSchedule(yesterday, 'left-over')];

    expect(candidateIds(tasks, schedules, today)).toEqual(['left-over', 'free']);
    expect(candidateIds(tasks, schedules, tomorrow)).toEqual(['left-over', 'free']);
    expect(generateFromCandidates(tasks, schedules, today)).toEqual(['free', 'left-over']);
  });

  it("keeps the target date's own scheduled tasks as candidates, so regenerating can place them again", () => {
    const tasks = [task('mine'), task('free')];
    const schedules = [storedSchedule(tomorrow, 'mine')];

    expect(candidateIds(tasks, schedules, tomorrow)).toEqual(['mine', 'free']);
    expect(generateFromCandidates(tasks, schedules, tomorrow)).toEqual(['free', 'mine']);
  });

  it('never offers a completed task', () => {
    const tasks = [task('done', { isCompleted: true }), task('free')];

    expect(candidateIds(tasks, [], today)).toEqual(['free']);
  });

  it('keeps the tasks in their given order', () => {
    const tasks = [task('c'), task('a'), task('b')];

    expect(candidateIds(tasks, [storedSchedule(tomorrow, 'a')], today)).toEqual(['c', 'b']);
  });
});
