import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TasksProvider } from '@/application/context/TasksProvider';
import { InMemoryTaskRepository } from '@/repositories/memory/InMemoryTaskRepository';
import { TasksView } from './TasksView';

afterEach(cleanup);

const clock = () => new Date('2026-12-03T09:00:00.000Z');

function renderTasksView() {
  render(
    <TasksProvider taskRepository={new InMemoryTaskRepository()} clock={clock}>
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

    const items = within(screen.getByRole('list')).getAllByRole('listitem');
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
