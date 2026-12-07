import { describe, expect, it } from 'vitest';
import { newTask } from './newTask';

const now = new Date('2026-12-03T09:15:00.000Z');

describe('newTask', () => {
  it('creates an unfinished task stamped with the given time', () => {
    const task = newTask(
      { title: 'Write report', description: 'Chapter 2', durationMinutes: 45 },
      'task-1',
      now,
    );

    expect(task).toEqual({
      id: 'task-1',
      title: 'Write report',
      description: 'Chapter 2',
      durationMinutes: 45,
      isCompleted: false,
      createdAt: '2026-12-03T09:15:00.000Z',
      updatedAt: '2026-12-03T09:15:00.000Z',
    });
  });

  it('leaves out an absent description', () => {
    const task = newTask({ title: 'Call Sam', durationMinutes: 30 }, 'task-2', now);

    expect(task).not.toHaveProperty('description');
  });
});
