import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PlanProvider } from '@/application/context/PlanProvider';
import { createPlan } from '@/application/plan';
import { InMemoryPlanStorage } from '@/repositories/memory/InMemoryPlanStorage';
import { AppLayout } from './AppLayout';

afterEach(cleanup);

// 09:00 local time on 3 December 2026, so "today" is 2026-12-03 in every time zone.
const fixedClock = () => new Date(2026, 11, 3, 9, 0);

function renderApp(storage = new InMemoryPlanStorage()) {
  return render(
    <PlanProvider plan={createPlan({ storage, clock: fixedClock })}>
      <AppLayout />
    </PlanProvider>,
  );
}

describe('AppLayout', () => {
  it('opens on the Plan view', () => {
    renderApp();

    expect(screen.getByRole('heading', { name: 'Plan' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Tasks' })).toBeNull();
  });

  it('switches between the Plan and Tasks views with one click', () => {
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: 'Tasks' }));
    expect(screen.getByRole('heading', { name: 'Tasks' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Plan' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Plan' }));
    expect(screen.getByRole('heading', { name: 'Plan' })).toBeDefined();
  });
});

const storedPlan = () =>
  new InMemoryPlanStorage({
    tasks: [
      {
        id: 'read',
        title: 'Read',
        durationMinutes: 60,
        isCompleted: false,
        createdAt: '2026-12-01T08:00:00.000Z',
        updatedAt: '2026-12-01T08:00:00.000Z',
      },
    ],
    windows: [
      { id: 'today', date: '2026-12-03', startTime: '10:00', endTime: '12:00' },
      { id: 'tomorrow', date: '2026-12-04', startTime: '14:00', endTime: '15:00' },
    ],
    schedules: [
      {
        date: '2026-12-03',
        generatedAt: '2026-12-01T08:00:00.000Z',
        scheduledTasks: [{ taskId: 'read', startTime: '10:00', endTime: '11:00' }],
      },
    ],
  });

describe('AppLayout on the Plan module', () => {
  it('shows all seven days of the selected week and navigates to another week', async () => {
    renderApp(storedPlan());
    await screen.findByRole('button', { name: 'Mark Read completed' });

    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(7);
    expect(screen.getByRole('heading', { name: /Monday, Nov 30/ })).toBeDefined();
    expect(screen.getByRole('heading', { name: /Sunday, Dec 6/ })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('heading', { name: /Monday, Dec 7/ })).toBeDefined();
    expect(screen.queryByText('Read')).toBeNull();

    fireEvent.change(screen.getByLabelText('Choose a week'), { target: { value: '2026-12-04' } });
    expect(screen.getByRole('heading', { name: /Friday, Dec 4/ })).toBeDefined();
    expect(screen.queryByText(/Loading/)).toBeNull();
  });

  it('ignores picker text that is not a calendar date', async () => {
    renderApp(storedPlan());
    await screen.findByRole('button', { name: 'Mark Read completed' });

    fireEvent.change(screen.getByLabelText('Choose a week'), { target: { value: '' } });

    expect(screen.getByLabelText('Choose a week')).toHaveProperty('value', '2026-12-03');
    const today = screen.getByRole('region', { name: /Thursday, Dec 3/ });
    expect(within(today).getByText('Availability (1)')).toBeDefined();
  });

  it('shows a completion in the schedule at once in the Tasks view too', async () => {
    renderApp(storedPlan());
    fireEvent.click(await screen.findByRole('button', { name: 'Mark Read completed' }));
    await screen.findByRole('button', { name: 'Mark Read unfinished' });

    fireEvent.click(screen.getByRole('button', { name: 'Tasks' }));

    const completed = screen.getByRole('list', { name: 'Completed tasks' });
    expect(within(completed).getByText('Read')).toBeDefined();
  });

  it('shows one error in the open view and lets it be dismissed', async () => {
    const storage = storedPlan();
    renderApp(storage);
    const complete = await screen.findByRole('button', { name: 'Mark Read completed' });
    storage.failWrites = true;

    fireEvent.click(complete);

    expect(await screen.findAllByText(/could not be saved/)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(/could not be saved/)).toBeNull();
  });
});
