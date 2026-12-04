import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { InMemoryPlanStorage } from '@/repositories/memory/InMemoryPlanStorage';
import { createPlan } from '../plan';
import { PlanProvider } from '../context/PlanProvider';
import { usePlan } from './usePlan';
import { useDailyScheduleView } from './useDailyScheduleView';

// 09:00 local time on 3 December 2026, so "today" is 2026-12-03 in every time zone.
const fixedClock = () => new Date(2026, 11, 3, 9, 0);

function task(id: string, extra: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes: 60,
    isCompleted: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...extra,
  };
}

function schedule(date: string, ...blocks: [string, string, string][]): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-01T08:00:00.000Z',
    scheduledTasks: blocks.map(([taskId, startTime, endTime]) => ({ taskId, startTime, endTime })),
  };
}

const storage = () =>
  new InMemoryPlanStorage({
    tasks: [task('a'), task('b'), task('c')],
    windows: [
      { id: 'today', date: '2026-12-03', startTime: '09:00', endTime: '12:00' },
      { id: 'tomorrow', date: '2026-12-04', startTime: '14:00', endTime: '15:00' },
    ],
    schedules: [
      schedule('2026-12-03', ['a', '09:00', '10:00'], ['b', '10:00', '11:00']),
      schedule('2026-12-04', ['c', '14:00', '15:00']),
    ],
  });

async function renderView(initialDate: string) {
  const plan = createPlan({ storage: storage(), clock: fixedClock });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PlanProvider plan={plan} clock={fixedClock}>
      {children}
    </PlanProvider>
  );
  const rendered = renderHook(
    ({ date }: { date: string }) => ({ plan: usePlan(), view: useDailyScheduleView(date) }),
    { wrapper, initialProps: { date: initialDate } },
  );
  await waitFor(() => expect(rendered.result.current.plan.isReady).toBe(true));
  return rendered;
}

const titles = (items: { task: TaskRecord }[]) => items.map(({ task }) => task.title);

describe('useDailyScheduleView', () => {
  it('shows the date passed in, switching dates without another read', async () => {
    const { result, rerender } = await renderView('2026-12-03');

    expect(titles(result.current.view.scheduledItems)).toEqual(['Task a', 'Task b']);
    expect(result.current.view.isToday).toBe(true);
    expect(result.current.view.nextTask?.task.id).toBe('a');

    rerender({ date: '2026-12-04' });

    expect(titles(result.current.view.scheduledItems)).toEqual(['Task c']);
    expect(result.current.view.isToday).toBe(false);
    expect(result.current.view.nextTask).toBeNull();

    rerender({ date: '2026-12-05' });

    expect(result.current.view.hasSchedule).toBe(false);
    expect(result.current.view.scheduledItems).toEqual([]);
  });

  it('updates once a write is confirmed', async () => {
    const { result } = await renderView('2026-12-03');

    await act(() => result.current.plan.completeTask('a'));

    expect(result.current.view.scheduledItems[0].task.isCompleted).toBe(true);
    expect(result.current.view.nextTask?.task.id).toBe('b');
  });

  it('keeps the same result while nothing it depends on changes', async () => {
    const { result, rerender } = await renderView('2026-12-03');
    const before = result.current.view;

    rerender({ date: '2026-12-03' });

    expect(result.current.view).toBe(before);
  });
});
