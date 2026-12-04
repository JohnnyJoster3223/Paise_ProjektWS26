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
  it("switches the Plan view's date without a loading state", async () => {
    renderApp(storedPlan());
    await screen.findByRole('button', { name: 'Remove window 10:00–12:00' });

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-04' } });

    // Synchronously: the other date's windows are already held.
    expect(screen.getByRole('button', { name: 'Remove window 14:00–15:00' })).toBeDefined();
    expect(screen.queryByText(/Loading/)).toBeNull();
    expect(screen.getByText(/No schedule for this date yet/)).toBeDefined();
  });

  it('ignores picker text that is not a calendar date', async () => {
    renderApp(storedPlan());
    await screen.findByRole('button', { name: 'Remove window 10:00–12:00' });

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '' } });

    expect(screen.getByLabelText('Date')).toHaveProperty('value', '2026-12-03');
    expect(screen.getByRole('button', { name: 'Remove window 10:00–12:00' })).toBeDefined();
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
