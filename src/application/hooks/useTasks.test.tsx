import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { TaskRecord } from '@/domain/models/task';
import { InMemoryTaskRepository } from '@/repositories/memory/InMemoryTaskRepository';
import type { TaskRepository } from '@/repositories/interfaces';
import { TasksProvider } from '../context/TasksProvider';
import { useTasks } from './useTasks';

const fixedNow = new Date('2026-12-03T09:00:00.000Z');
const fixedClock = () => fixedNow;

const savedTask: TaskRecord = {
  id: 'saved-1',
  title: 'Read chapter 3',
  durationMinutes: 60,
  isCompleted: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function renderUseTasks(taskRepository: TaskRepository) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TasksProvider taskRepository={taskRepository} clock={fixedClock}>
      {children}
    </TasksProvider>
  );
  return renderHook(() => useTasks(), { wrapper });
}

describe('useTasks: loading at start-up', () => {
  it('shows a loading state, then the saved tasks', async () => {
    const { result } = renderUseTasks(new InMemoryTaskRepository({ tasks: [savedTask] }));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.tasks).toEqual([]);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.tasks).toEqual([savedTask]);
    expect(result.current.error).toBeNull();
  });

  it('exposes an error when the tasks cannot be read', async () => {
    const { result } = renderUseTasks(new InMemoryTaskRepository({ failReads: true }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.tasks).toEqual([]);
    expect(result.current.error?.message).toMatch(/could not be loaded/);
  });
});

describe('useTasks: creating a task', () => {
  it('saves a valid task and lists it, stamped by the clock', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.createTask>> | undefined;
    await act(async () => {
      outcome = await result.current.createTask({
        title: '  Write report ',
        description: 'Chapter 2',
        durationMinutes: '45',
      });
    });

    const expectedTask = {
      id: expect.any(String),
      title: 'Write report',
      description: 'Chapter 2',
      durationMinutes: 45,
      isCompleted: false,
      createdAt: '2026-12-03T09:00:00.000Z',
      updatedAt: '2026-12-03T09:00:00.000Z',
    };
    expect(outcome).toEqual({ status: 'saved', task: expectedTask });
    expect(result.current.tasks).toEqual([savedTask, expectedTask]);
    expect(await repository.getAll()).toEqual([savedTask, expectedTask]);
  });

  it('gives each task its own id', async () => {
    const { result } = renderUseTasks(new InMemoryTaskRepository());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createTask({ title: 'One', description: '', durationMinutes: '30' });
      await result.current.createTask({ title: 'Two', description: '', durationMinutes: '30' });
    });

    const [first, second] = result.current.tasks;
    expect(first.id).not.toBe(second.id);
  });

  it('rejects invalid input with messages and saves nothing', async () => {
    const repository = new InMemoryTaskRepository();
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.createTask>> | undefined;
    await act(async () => {
      outcome = await result.current.createTask({
        title: ' ',
        description: '',
        durationMinutes: '1.5',
      });
    });

    expect(outcome).toEqual({
      status: 'invalid',
      errors: {
        title: 'Enter a title.',
        durationMinutes: 'Enter the duration in whole minutes.',
      },
    });
    expect(result.current.tasks).toEqual([]);
    expect(await repository.getAll()).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('keeps a saved task after a reload', async () => {
    const repository = new InMemoryTaskRepository();
    const first = renderUseTasks(repository);
    await waitFor(() => expect(first.result.current.isLoading).toBe(false));
    await act(async () => {
      await first.result.current.createTask({
        title: 'Survive',
        description: '',
        durationMinutes: '30',
      });
    });
    first.unmount();

    const reloaded = renderUseTasks(repository);
    await waitFor(() => expect(reloaded.result.current.isLoading).toBe(false));

    expect(reloaded.result.current.tasks.map((task) => task.title)).toEqual(['Survive']);
  });
});

describe('useTasks: priority ranking', () => {
  const stored = (overrides: Partial<TaskRecord>): TaskRecord => ({
    ...savedTask,
    ...overrides,
  });

  it('lists unfinished tasks by priority, ranked at the clock', async () => {
    const repository = new InMemoryTaskRepository({
      tasks: [
        stored({ id: 'plain', title: 'Plain' }),
        stored({ id: 'overdue', title: 'Overdue', deadline: '2026-12-02T23:59:00.000Z' }),
        stored({ id: 'done', title: 'Done', isCompleted: true }),
      ],
    });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(
      result.current.rankedTasks.map((entry) => [entry.task.id, entry.priority.score]),
    ).toEqual([
      ['overdue', 85],
      ['plain', 35],
    ]);
  });

  it('saves a deadline and importance and ranks the new task', async () => {
    const repository = new InMemoryTaskRepository();
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createTask({
        title: 'Late',
        description: '',
        durationMinutes: '30',
        deadline: '2020-01-01',
        importance: 'HIGH',
      });
      await result.current.createTask({
        title: 'Easy',
        description: '',
        durationMinutes: '30',
        deadline: '',
        importance: '',
      });
    });

    const [late, easy] = result.current.rankedTasks;
    expect(late.task).toMatchObject({ title: 'Late', importance: 'HIGH' });
    expect(late.priority.score).toBe(100);
    expect(easy.task.title).toBe('Easy');
    expect(easy.task).not.toHaveProperty('importance');
    expect(easy.task).not.toHaveProperty('deadline');
    expect((await repository.getAll()).map((task) => task.title)).toContain('Late');
  });
});

describe('useTasks: storage failure (NFR-04)', () => {
  it('shows an error and keeps the last saved state when saving fails', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    repository.failWrites = true;
    let outcome: Awaited<ReturnType<typeof result.current.createTask>> | undefined;
    await act(async () => {
      outcome = await result.current.createTask({
        title: 'Lost',
        description: '',
        durationMinutes: '30',
      });
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.tasks).toEqual([savedTask]);
    expect(result.current.error?.message).toMatch(/could not be saved/);
    repository.failWrites = false;
    expect(await repository.getAll()).toEqual([savedTask]);
  });

  it('refuses to save after a failed load, so the list never hides tasks it could not read', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask], failReads: true });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isReady).toBe(false);

    let outcome: Awaited<ReturnType<typeof result.current.createTask>> | undefined;
    await act(async () => {
      outcome = await result.current.createTask({
        title: 'New',
        description: '',
        durationMinutes: '30',
      });
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.tasks).toEqual([]);
    expect(result.current.error?.message).toMatch(/could not be loaded/);
    repository.failReads = false;
    expect(await repository.getAll()).toEqual([savedTask]);
  });

  it('clears the error when dismissed or when the next save succeeds', async () => {
    const repository = new InMemoryTaskRepository({ failWrites: true });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createTask({ title: 'Lost', description: '', durationMinutes: '30' });
    });
    act(() => result.current.dismissError());
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.createTask({ title: 'Lost', description: '', durationMinutes: '30' });
    });
    expect(result.current.error).not.toBeNull();
    repository.failWrites = false;
    await act(async () => {
      await result.current.createTask({ title: 'Kept', description: '', durationMinutes: '30' });
    });
    expect(result.current.error).toBeNull();
    expect(result.current.tasks.map((task) => task.title)).toEqual(['Kept']);
  });
});

describe('useTasks: editing a task', () => {
  it('saves valid changes, stamps them, and re-ranks immediately', async () => {
    const other: TaskRecord = { ...savedTask, id: 'other', title: 'Other' };
    const repository = new InMemoryTaskRepository({ tasks: [savedTask, other] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.updateTask>> | undefined;
    await act(async () => {
      outcome = await result.current.updateTask('saved-1', {
        title: ' Read chapter 4 ',
        description: '',
        durationMinutes: '90',
        deadline: '2020-01-01',
        importance: 'HIGH',
      });
    });

    const expectedTask = {
      id: 'saved-1',
      title: 'Read chapter 4',
      durationMinutes: 90,
      deadline: expect.any(String),
      importance: 'HIGH',
      isCompleted: false,
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-03T09:00:00.000Z',
    };
    expect(outcome).toEqual({ status: 'saved', task: expectedTask });
    expect(result.current.tasks).toEqual([expectedTask, other]);
    expect(
      result.current.rankedTasks.map((entry) => [entry.task.id, entry.priority.score]),
    ).toEqual([
      ['saved-1', 100],
      ['other', 35],
    ]);
    expect(await repository.getAll()).toEqual([expectedTask, other]);
  });

  it('removes deadline and importance independently', async () => {
    const repository = new InMemoryTaskRepository({
      tasks: [{ ...savedTask, deadline: '2026-12-10T22:59:00.000Z', importance: 'LOW' }],
    });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.updateTask('saved-1', {
        title: 'Read chapter 3',
        description: '',
        durationMinutes: '60',
        deadline: '2026-12-10',
        importance: '',
      });
    });
    expect(result.current.tasks[0]).toHaveProperty('deadline');
    expect(result.current.tasks[0]).not.toHaveProperty('importance');

    await act(async () => {
      await result.current.updateTask('saved-1', {
        title: 'Read chapter 3',
        description: '',
        durationMinutes: '60',
        deadline: '',
        importance: 'HIGH',
      });
    });
    expect(result.current.tasks[0]).not.toHaveProperty('deadline');
    expect(result.current.tasks[0]).toHaveProperty('importance', 'HIGH');
    expect(await repository.getAll()).toEqual(result.current.tasks);
  });

  it('rejects invalid changes with the creation messages and keeps the stored task', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.updateTask>> | undefined;
    await act(async () => {
      outcome = await result.current.updateTask('saved-1', {
        title: '',
        description: '',
        durationMinutes: '0',
      });
    });

    expect(outcome).toEqual({
      status: 'invalid',
      errors: {
        title: 'Enter a title.',
        durationMinutes: 'Enter a duration of at least 1 minute.',
      },
    });
    expect(result.current.tasks).toEqual([savedTask]);
    expect(await repository.getAll()).toEqual([savedTask]);
  });

  it('shows an error and keeps the last saved task when saving the edit fails', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    repository.failWrites = true;
    let outcome: Awaited<ReturnType<typeof result.current.updateTask>> | undefined;
    await act(async () => {
      outcome = await result.current.updateTask('saved-1', {
        title: 'Changed',
        description: '',
        durationMinutes: '30',
      });
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.tasks).toEqual([savedTask]);
    expect(result.current.error?.message).toMatch(/could not be saved/);
    repository.failWrites = false;
    expect(await repository.getAll()).toEqual([savedTask]);
  });

  it('refuses to edit a task it does not hold', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.updateTask>> | undefined;
    await act(async () => {
      outcome = await result.current.updateTask('missing', {
        title: 'Ghost',
        description: '',
        durationMinutes: '30',
      });
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(await repository.getAll()).toEqual([savedTask]);
  });
});

describe('useTasks: deleting a task', () => {
  it('removes the task from the list and from storage', async () => {
    const other: TaskRecord = { ...savedTask, id: 'other', title: 'Other' };
    const repository = new InMemoryTaskRepository({ tasks: [savedTask, other] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.deleteTask>> | undefined;
    await act(async () => {
      outcome = await result.current.deleteTask('saved-1');
    });

    expect(outcome).toEqual({ status: 'deleted' });
    expect(result.current.tasks).toEqual([other]);
    expect(result.current.rankedTasks.map((entry) => entry.task.id)).toEqual(['other']);
    expect(await repository.getAll()).toEqual([other]);
  });

  it('shows an error and keeps the task when deleting fails', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    repository.failWrites = true;
    let outcome: Awaited<ReturnType<typeof result.current.deleteTask>> | undefined;
    await act(async () => {
      outcome = await result.current.deleteTask('saved-1');
    });

    expect(outcome).toEqual({ status: 'failed' });
    expect(result.current.tasks).toEqual([savedTask]);
    expect(result.current.error?.message).toMatch(/could not be deleted/);
    repository.failWrites = false;
    expect(await repository.getAll()).toEqual([savedTask]);
  });

  it('refuses to edit or delete after a failed load', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask], failReads: true });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let deleted: Awaited<ReturnType<typeof result.current.deleteTask>> | undefined;
    let updated: Awaited<ReturnType<typeof result.current.updateTask>> | undefined;
    await act(async () => {
      deleted = await result.current.deleteTask('saved-1');
      updated = await result.current.updateTask('saved-1', {
        title: 'Changed',
        description: '',
        durationMinutes: '30',
      });
    });

    expect(deleted).toEqual({ status: 'failed' });
    expect(updated).toEqual({ status: 'failed' });
    repository.failReads = false;
    expect(await repository.getAll()).toEqual([savedTask]);
  });
});

describe('useTasks: completing a task', () => {
  it('marks the task completed, drops it from the ranking and keeps it after a reload', async () => {
    const other: TaskRecord = { ...savedTask, id: 'other', title: 'Other' };
    const repository = new InMemoryTaskRepository({ tasks: [savedTask, other] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.completeTask>> | undefined;
    await act(async () => {
      outcome = await result.current.completeTask('saved-1');
    });

    const completed: TaskRecord = {
      ...savedTask,
      isCompleted: true,
      updatedAt: '2026-12-03T09:00:00.000Z',
    };
    expect(outcome).toEqual({ status: 'saved', task: completed });
    expect(result.current.tasks).toEqual([completed, other]);
    expect(result.current.rankedTasks.map((entry) => entry.task.id)).toEqual(['other']);
    expect(result.current.completedTasks).toEqual([completed]);

    const reloaded = renderUseTasks(repository);
    await waitFor(() => expect(reloaded.result.current.isLoading).toBe(false));
    expect(reloaded.result.current.tasks).toEqual([completed, other]);
  });
});

describe('useTasks: marking a completed task unfinished again', () => {
  it('returns the task to the ranking and saves it', async () => {
    const completed: TaskRecord = { ...savedTask, isCompleted: true };
    const repository = new InMemoryTaskRepository({ tasks: [completed] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.rankedTasks).toEqual([]);

    await act(async () => {
      await result.current.markTaskUnfinished('saved-1');
    });

    const reopened: TaskRecord = { ...savedTask, updatedAt: '2026-12-03T09:00:00.000Z' };
    expect(result.current.tasks).toEqual([reopened]);
    expect(result.current.rankedTasks.map((entry) => entry.task.id)).toEqual(['saved-1']);
    expect(result.current.completedTasks).toEqual([]);
    expect(await repository.getAll()).toEqual([reopened]);
  });
});

describe('useTasks: completion storage failure (NFR-04)', () => {
  it('keeps the previous completion state and shows an error when saving fails', async () => {
    const completed: TaskRecord = { ...savedTask, id: 'done', title: 'Done', isCompleted: true };
    const repository = new InMemoryTaskRepository({ tasks: [savedTask, completed] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    repository.failWrites = true;
    let completing: Awaited<ReturnType<typeof result.current.completeTask>> | undefined;
    let reopening: Awaited<ReturnType<typeof result.current.markTaskUnfinished>> | undefined;
    await act(async () => {
      completing = await result.current.completeTask('saved-1');
      reopening = await result.current.markTaskUnfinished('done');
    });

    expect(completing).toEqual({ status: 'failed' });
    expect(reopening).toEqual({ status: 'failed' });
    expect(result.current.tasks).toEqual([savedTask, completed]);
    expect(result.current.rankedTasks.map((entry) => entry.task.id)).toEqual(['saved-1']);
    expect(result.current.error?.message).toMatch(/could not be saved/);
    repository.failWrites = false;
    expect(await repository.getAll()).toEqual([savedTask, completed]);
  });

  it('refuses to change completion after a failed load', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [savedTask], failReads: true });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let outcome: Awaited<ReturnType<typeof result.current.completeTask>> | undefined;
    await act(async () => {
      outcome = await result.current.completeTask('saved-1');
    });

    expect(outcome).toEqual({ status: 'failed' });
    repository.failReads = false;
    expect(await repository.getAll()).toEqual([savedTask]);
  });
});

describe('useTasks: completion that is already in place', () => {
  it('leaves a task untouched when it already has the requested state', async () => {
    const completed: TaskRecord = { ...savedTask, id: 'done', title: 'Done', isCompleted: true };
    const repository = new InMemoryTaskRepository({ tasks: [savedTask, completed] });
    const { result } = renderUseTasks(repository);
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let completing: Awaited<ReturnType<typeof result.current.completeTask>> | undefined;
    let reopening: Awaited<ReturnType<typeof result.current.markTaskUnfinished>> | undefined;
    await act(async () => {
      completing = await result.current.completeTask('done');
      reopening = await result.current.markTaskUnfinished('saved-1');
    });

    expect(completing).toEqual({ status: 'saved', task: completed });
    expect(reopening).toEqual({ status: 'saved', task: savedTask });
    expect(await repository.getAll()).toEqual([savedTask, completed]);
  });
});
