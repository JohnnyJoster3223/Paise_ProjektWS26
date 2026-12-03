import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AvailabilityProvider } from '@/application/context/AvailabilityProvider';
import { TasksProvider } from '@/application/context/TasksProvider';
import { InMemoryAvailabilityWindowRepository } from '@/repositories/memory/InMemoryAvailabilityWindowRepository';
import { InMemoryTaskRepository } from '@/repositories/memory/InMemoryTaskRepository';
import { AppLayout } from './AppLayout';

afterEach(cleanup);

const fixedClock = () => new Date('2026-12-03T09:00:00.000Z');

function renderApp() {
  return render(
    <TasksProvider taskRepository={new InMemoryTaskRepository()} clock={fixedClock}>
      <AvailabilityProvider
        windowRepository={new InMemoryAvailabilityWindowRepository()}
        clock={fixedClock}
      >
        <AppLayout />
      </AvailabilityProvider>
    </TasksProvider>,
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
