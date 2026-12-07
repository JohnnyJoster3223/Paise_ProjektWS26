import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '../models/task';
import { editTask, taskToInput } from './editTask';

const stored: TaskRecord = {
  id: 'task-1',
  title: 'Write report',
  description: 'Chapter 2',
  durationMinutes: 45,
  deadline: new Date(2026, 11, 10, 23, 59).toISOString(),
  importance: 'HIGH',
  isCompleted: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const now = new Date('2026-12-03T09:15:00.000Z');

describe('editTask', () => {
  it('applies the edited values, keeping id, completion and creation time', () => {
    const edited = editTask(stored, { title: 'Write summary', durationMinutes: 20 }, now);

    expect(edited).toEqual({
      id: 'task-1',
      title: 'Write summary',
      durationMinutes: 20,
      isCompleted: false,
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-03T09:15:00.000Z',
    });
  });

  it('removes a deadline and importance that the edit leaves out', () => {
    const edited = editTask(stored, { title: 'Write report', durationMinutes: 45 }, now);

    expect(edited).not.toHaveProperty('deadline');
    expect(edited).not.toHaveProperty('importance');
    expect(edited).not.toHaveProperty('description');
  });
});

describe('taskToInput', () => {
  it('fills the task form with the stored values, deadline as its local date', () => {
    expect(taskToInput(stored)).toEqual({
      title: 'Write report',
      description: 'Chapter 2',
      durationMinutes: '45',
      deadline: '2026-12-10',
      importance: 'HIGH',
    });
  });

  it('leaves absent optional values empty', () => {
    const { description: _d, deadline: _dl, importance: _i, ...plain } = stored;
    void [_d, _dl, _i];

    expect(taskToInput(plain)).toEqual({
      title: 'Write report',
      description: '',
      durationMinutes: '45',
      deadline: '',
      importance: '',
    });
  });
});
