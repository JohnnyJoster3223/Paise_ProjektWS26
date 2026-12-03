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
