import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '../models/task';
import { setTaskCompletion } from './setTaskCompletion';

const unfinished: TaskRecord = {
  id: 'task-1',
  title: 'Write report',
  description: 'Chapter 2',
  durationMinutes: 45,
  deadline: '2026-12-10T22:59:00.000Z',
  importance: 'HIGH',
  isCompleted: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const now = new Date('2026-12-03T09:15:00.000Z');

describe('setTaskCompletion', () => {
  it('marks a task completed, keeping its details and stamping the change', () => {
    expect(setTaskCompletion(unfinished, true, now)).toEqual({
      id: 'task-1',
      title: 'Write report',
      description: 'Chapter 2',
      durationMinutes: 45,
      deadline: '2026-12-10T22:59:00.000Z',
      importance: 'HIGH',
      isCompleted: true,
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-03T09:15:00.000Z',
    });
  });

  it('marks a completed task unfinished again', () => {
    const completed: TaskRecord = { ...unfinished, isCompleted: true };

    const reopened = setTaskCompletion(completed, false, now);

    expect(reopened.isCompleted).toBe(false);
    expect(reopened.updatedAt).toBe('2026-12-03T09:15:00.000Z');
  });
});
