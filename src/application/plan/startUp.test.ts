import { describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { InMemoryPlanStorage } from '@/repositories/memory/InMemoryPlanStorage';
import { createPlan, type Plan } from '.';
import { readStored } from './planTestKit';

const fixedClock = () => new Date('2026-12-03T09:00:00.000Z');

const savedTask: TaskRecord = {
  id: 'saved-1',
  title: 'Read chapter 3',
  durationMinutes: 60,
  isCompleted: false,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};
const savedWindow = { id: 'w-1', date: '2026-12-03', startTime: '09:00', endTime: '12:00' };
const savedSchedule: DailyScheduleRecord = {
  date: '2026-12-03',
  generatedAt: '2026-12-03T08:00:00.000Z',
  scheduledTasks: [{ taskId: 'saved-1', startTime: '09:00', endTime: '10:00' }],
};

/** Resolves once the start-up load has succeeded or failed. */
function settled(plan: Plan): Promise<void> {
  return new Promise((resolve) => {
    const unsubscribe = plan.subscribe(() => {
      const { isReady, error } = plan.getSnapshot();
      if (isReady || error !== null) {
        unsubscribe();
        resolve();
      }
    });
  });
}

describe('Plan: start-up load', () => {
  it('holds every task, window and schedule once loaded, and notifies subscribers', async () => {
    const storage = new InMemoryPlanStorage({
      tasks: [savedTask],
      windows: [savedWindow],
      schedules: [savedSchedule],
    });
    const plan = createPlan({ storage, clock: fixedClock });

    expect(plan.getSnapshot()).toMatchObject({ isLoading: true, isReady: false });
    await settled(plan);

    expect(plan.getSnapshot()).toEqual({
      records: { tasks: [savedTask], windows: [savedWindow], schedules: [savedSchedule] },
      isLoading: false,
      isReady: true,
      error: null,
    });
  });

  it('sets one "could not be loaded" error when the load fails, and stays not ready', async () => {
    const plan = createPlan({
      storage: new InMemoryPlanStorage({ tasks: [savedTask], failReads: true }),
      clock: fixedClock,
    });

    await settled(plan);

    const { records, isReady, error } = plan.getSnapshot();
    expect(isReady).toBe(false);
    expect(records).toEqual({ tasks: [], windows: [], schedules: [] });
    expect(error?.message).toMatch(/could not be loaded.*reload the page/i);

    // Dismissing the message does not make the failed load look pending again.
    plan.dismissError();
    expect(plan.getSnapshot()).toMatchObject({ isLoading: false, isReady: false, error: null });
  });

  it('refuses every operation before the load succeeds, storing nothing', async () => {
    const before = { tasks: [savedTask], windows: [savedWindow], schedules: [savedSchedule] };
    const storage = new InMemoryPlanStorage({ ...before, failReads: true });
    const plan = createPlan({ storage, clock: fixedClock });
    await settled(plan);
    storage.failReads = false;

    const outcomes = await Promise.all([
      plan.createTask({ title: 'New', description: '', durationMinutes: '30' }),
      plan.updateTask('saved-1', { title: 'Edited', description: '', durationMinutes: '30' }),
      plan.deleteTask('saved-1'),
      plan.completeTask('saved-1'),
      plan.markTaskUnfinished('saved-1'),
      plan.addWindow({ date: '2026-12-03', startTime: '13:00', endTime: '14:00' }),
      plan.removeWindow('w-1'),
      plan.generate('2026-12-03'),
    ]);

    expect(outcomes).toEqual(Array(8).fill({ status: 'failed' }));
    expect(await readStored(storage)).toEqual(before);
  });

  it('refuses operations called while the load is still running', async () => {
    const storage = new InMemoryPlanStorage({ tasks: [savedTask] });
    const plan = createPlan({ storage, clock: fixedClock });

    const outcome = await plan.deleteTask('saved-1');
    await settled(plan);

    expect(outcome).toEqual({ status: 'failed' });
    expect(plan.getSnapshot().records.tasks).toEqual([savedTask]);
  });

  it('clears the error on dismissError and notifies subscribers', async () => {
    const plan = createPlan({
      storage: new InMemoryPlanStorage({ failReads: true }),
      clock: fixedClock,
    });
    await settled(plan);
    let notified = 0;
    plan.subscribe(() => notified++);

    plan.dismissError();

    expect(plan.getSnapshot().error).toBeNull();
    expect(notified).toBe(1);
  });
});
