import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TasksProvider } from '@/application/context/TasksProvider';
import type { TaskRecord } from '@/domain/models/task';
import { InMemoryTaskRepository } from '@/repositories/memory/InMemoryTaskRepository';
import { TasksView } from './TasksView';

afterEach(cleanup);

const clock = () => new Date('2026-12-03T09:00:00.000Z');

function renderTasksView(repository = new InMemoryTaskRepository()) {
  render(
    <TasksProvider taskRepository={repository} clock={clock}>
      <TasksView />
    </TasksProvider>,
  );
}

async function addTask(title: string, options: { deadline?: string; importance?: string } = {}) {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: title } });
  if (options.deadline) {
    fireEvent.change(screen.getByLabelText('Deadline (optional)'), {
      target: { value: options.deadline },
    });
  }
  if (options.importance) {
    fireEvent.change(screen.getByLabelText('Importance'), {
      target: { value: options.importance },
    });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Add task' }));
  await screen.findByText(title);
}

describe('TasksView: ranked list', () => {
  it('lists tasks by priority with their scores, accepting a past deadline', async () => {
    renderTasksView();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Add task' })).toHaveProperty('disabled', false),
    );

    await addTask('Relax');
    await addTask('Overdue', { deadline: '2020-01-01', importance: 'HIGH' });

    const items = taskItems();
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining('Overdue'),
      expect.stringContaining('Relax'),
    ]);
    expect(items[0].textContent).toContain('Priority score 100');
    expect(items[1].textContent).toContain('Priority score 35');
  });

  it('offers None, Low, Medium and High for importance, starting on None', async () => {
    renderTasksView();

    const select = screen.getByLabelText('Importance') as HTMLSelectElement;
    expect([...select.options].map((option) => option.text)).toEqual([
      'None',
      'Low',
      'Medium',
      'High',
    ]);
    expect(select.value).toBe('');
  });
});

const stored: TaskRecord = {
  id: 'task-1',
  title: 'Relax',
  description: 'On the sofa',
  durationMinutes: 45,
  deadline: new Date(2026, 11, 10, 23, 59).toISOString(),
  importance: 'LOW',
  isCompleted: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

function taskItems() {
  return within(screen.getByRole('list', { name: 'Your tasks' })).getAllByRole('listitem');
}

describe('TasksView: editing a task', () => {
  it('opens the edit form with the current values and saves changes into the list', async () => {
    renderTasksView(new InMemoryTaskRepository({ tasks: [stored] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Relax' }));

    const form = within(screen.getByRole('form', { name: 'Edit task' }));
    expect(form.getByLabelText('Title')).toHaveProperty('value', 'Relax');
    expect(form.getByLabelText('Description (optional)')).toHaveProperty('value', 'On the sofa');
    expect(form.getByLabelText('Estimated duration (minutes)')).toHaveProperty('value', '45');
    expect(form.getByLabelText('Deadline (optional)')).toHaveProperty('value', '2026-12-10');
    expect(form.getByLabelText('Importance')).toHaveProperty('value', 'LOW');

    fireEvent.change(form.getByLabelText('Title'), { target: { value: 'Rest' } });
    fireEvent.change(form.getByLabelText('Deadline (optional)'), { target: { value: '' } });
    fireEvent.change(form.getByLabelText('Importance'), { target: { value: 'HIGH' } });
    fireEvent.click(form.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit task' })).toBeNull());
    const [item] = taskItems();
    expect(item.textContent).toContain('Rest');
    expect(item.textContent).toContain('High importance');
    expect(item.textContent).not.toContain('Deadline');
  });

  it('shows validation messages and keeps the form open', async () => {
    renderTasksView(new InMemoryTaskRepository({ tasks: [stored] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Relax' }));
    const form = within(screen.getByRole('form', { name: 'Edit task' }));

    fireEvent.change(form.getByLabelText('Title'), { target: { value: ' ' } });
    fireEvent.click(form.getByRole('button', { name: 'Save changes' }));

    expect(await form.findByText('Enter a title.')).toBeTruthy();
  });

  it('leaves the task unchanged when the edit is cancelled', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [stored] });
    renderTasksView(repository);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Relax' }));
    const form = within(screen.getByRole('form', { name: 'Edit task' }));

    fireEvent.change(form.getByLabelText('Title'), { target: { value: 'Changed' } });
    fireEvent.click(form.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('form', { name: 'Edit task' })).toBeNull();
    expect(taskItems()[0].textContent).toContain('Relax');
    expect(await repository.getAll()).toEqual([stored]);
  });

  it('shows an error and keeps the form and the saved task when saving fails', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [stored] });
    renderTasksView(repository);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Relax' }));
    const form = within(screen.getByRole('form', { name: 'Edit task' }));

    repository.failWrites = true;
    fireEvent.change(form.getByLabelText('Title'), { target: { value: 'Changed' } });
    fireEvent.click(form.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText(/could not be saved/)).toBeTruthy();
    expect(form.getByLabelText('Title')).toHaveProperty('value', 'Changed');
    repository.failWrites = false;
    expect(await repository.getAll()).toEqual([stored]);
  });
});

describe('TasksView: deleting a task', () => {
  it('keeps the task when the confirmation is cancelled', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [stored] });
    renderTasksView(repository);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Relax' }));

    expect(screen.getByText('Delete this task?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep task' }));

    expect(screen.queryByText('Delete this task?')).toBeNull();
    expect(taskItems()).toHaveLength(1);
    expect(await repository.getAll()).toEqual([stored]);
  });

  it('removes the task once deletion is confirmed', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [stored] });
    renderTasksView(repository);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Relax' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete task' }));

    expect(await screen.findByText(/No tasks yet/)).toBeTruthy();
    expect(await repository.getAll()).toEqual([]);
  });

  it('shows an error and keeps the task when deleting fails', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [stored] });
    renderTasksView(repository);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Relax' }));
    repository.failWrites = true;
    fireEvent.click(screen.getByRole('button', { name: 'Delete task' }));

    expect(await screen.findByText(/could not be deleted/)).toBeTruthy();
    expect(taskItems()[0].textContent).toContain('Relax');
  });
});

function completedItems() {
  return within(screen.getByRole('list', { name: 'Completed tasks' })).getAllByRole('listitem');
}

describe('TasksView: completing a task', () => {
  it('moves a completed task out of the ranked list into the completed section with its details', async () => {
    const other: TaskRecord = { ...stored, id: 'task-2', title: 'Study', description: undefined };
    const repository = new InMemoryTaskRepository({ tasks: [stored, other] });
    renderTasksView(repository);
    expect((await screen.findAllByText('Unfinished')).length).toBe(2);

    fireEvent.click(screen.getByRole('button', { name: 'Mark Relax completed' }));

    await waitFor(() => expect(taskItems()).toHaveLength(1));
    expect(taskItems()[0].textContent).toContain('Study');
    const [done] = completedItems();
    expect(done.textContent).toContain('Completed');
    expect(done.textContent).toContain('Relax');
    expect(done.textContent).toContain('On the sofa');
    expect(done.textContent).toContain('45 min');
    expect((await repository.getAll()).find((task) => task.id === 'task-1')?.isCompleted).toBe(
      true,
    );
  });
});

describe('TasksView: marking a completed task unfinished again', () => {
  it('returns the task to the ranked list', async () => {
    renderTasksView(new InMemoryTaskRepository({ tasks: [{ ...stored, isCompleted: true }] }));
    expect(await screen.findByText(/No unfinished tasks/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Mark Relax unfinished' }));

    await waitFor(() => expect(taskItems()).toHaveLength(1));
    expect(taskItems()[0].textContent).toContain('Unfinished');
    expect(screen.queryByRole('list', { name: 'Completed tasks' })).toBeNull();
  });

  it('shows an error and keeps the task completed when saving fails', async () => {
    const repository = new InMemoryTaskRepository({ tasks: [{ ...stored, isCompleted: true }] });
    renderTasksView(repository);
    const undo = await screen.findByRole('button', { name: 'Mark Relax unfinished' });
    repository.failWrites = true;

    fireEvent.click(undo);

    expect(await screen.findByText(/could not be saved/)).toBeTruthy();
    expect(completedItems()[0].textContent).toContain('Completed');
    expect(screen.queryByRole('list', { name: 'Your tasks' })).toBeNull();
  });
});
