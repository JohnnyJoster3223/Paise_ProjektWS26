import { describe, expect, it } from 'vitest';
import { findScheduleViolations } from '@/domain/scheduling/findScheduleViolations';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import {
  InMemoryPlanStorage,
  type InMemoryPlanStorageOptions,
} from '@/repositories/memory/InMemoryPlanStorage';
import { availabilityWindow, loadedPlanOver, NOW, schedule, task } from './planTestKit';

// A date after today, so no window is clipped to the fixed clock's time.
const DATE = '2026-12-05';

async function loadedPlan(options: InMemoryPlanStorageOptions = {}) {
  const storage = new InMemoryPlanStorage(options);
  return { storage, ...(await loadedPlanOver(storage)) };
}

/** The held schedule of `date`, after checking it against the schedule invariants. */
function soundSchedule(
  records: Awaited<ReturnType<typeof loadedPlan>>['held'],
  date: string,
): DailyScheduleRecord | undefined {
  const { tasks, windows, schedules } = records();
  const found = schedules.find((held) => held.date === date);
  if (found !== undefined) {
    expect(
      findScheduleViolations(
        found,
        tasks,
        windows.filter((window) => window.date === date),
      ),
    ).toEqual([]);
  }
  return found;
}

describe('Plan: generating a schedule', () => {
  it("places the candidates in priority order into the date's windows, replacing its schedule, in storage and memory", async () => {
    const { plan, notifications, stored, held } = await loadedPlan({
      tasks: [
        task('low', { importance: 'LOW' }),
        task('high', { importance: 'HIGH', durationMinutes: 90 }),
      ],
      windows: [
        availabilityWindow('w-1', DATE, '09:00', '11:00'),
        availabilityWindow('w-2', DATE, '13:00', '14:00'),
        availabilityWindow('w-elsewhere', '2026-12-06', '08:00', '20:00'),
      ],
      schedules: [schedule(DATE, ['old', '09:00', '10:00'])],
    });

    const outcome = await plan.generate(DATE);

    const generated: DailyScheduleRecord = {
      date: DATE,
      generatedAt: NOW,
      scheduledTasks: [
        { taskId: 'high', startTime: '09:00', endTime: '10:30' },
        { taskId: 'low', startTime: '13:00', endTime: '14:00' },
      ],
    };
    expect(outcome).toEqual({ status: 'generated' });
    expect(soundSchedule(held, DATE)).toEqual(generated);
    expect((await stored()).schedules).toEqual([generated]);
    expect(notifications.count).toBe(1);
  });

  it("never places a completed task or one reserved by today's or a later date's schedule", async () => {
    const reservations = [
      schedule('2026-12-02', ['past', '09:00', '10:00']),
      schedule('2026-12-03', ['today', '09:00', '10:00']),
      schedule('2026-12-07', ['later', '09:00', '10:00']),
    ];
    const { plan, stored, held } = await loadedPlan({
      tasks: [
        task('past'),
        task('today'),
        task('later'),
        task('done', { isCompleted: true }),
        task('free'),
      ],
      windows: [availabilityWindow('w-1', DATE, '08:00', '18:00')],
      schedules: reservations,
    });

    await plan.generate(DATE);

    const placed = soundSchedule(held, DATE)?.scheduledTasks.map(({ taskId }) => taskId);
    expect(placed?.sort()).toEqual(['free', 'past']);
    // The other dates' schedules are left as they are.
    expect((await stored()).schedules.filter(({ date }) => date !== DATE)).toEqual(reservations);
  });

  it('stores an empty schedule for a date without windows', async () => {
    const { plan, stored } = await loadedPlan({ tasks: [task('a')] });

    expect(await plan.generate(DATE)).toEqual({ status: 'generated' });

    expect((await stored()).schedules).toEqual([
      { date: DATE, generatedAt: NOW, scheduledTasks: [] },
    ]);
  });

  it('sees a task delete and a task created that committed before it', async () => {
    const { plan, stored, held } = await loadedPlan({
      tasks: [task('a')],
      windows: [availabilityWindow('w-1', DATE, '09:00', '17:00')],
    });

    const [, created] = await Promise.all([
      plan.deleteTask('a'),
      plan.createTask({ title: 'New', description: '', durationMinutes: '30' }),
      plan.generate(DATE),
    ]);

    const newId = (created as { task: { id: string } }).task.id;
    const expected = [
      {
        date: DATE,
        generatedAt: NOW,
        scheduledTasks: [{ taskId: newId, startTime: '09:00', endTime: '09:30' }],
      },
    ];
    expect(soundSchedule(held, DATE)).toEqual(expected[0]);
    expect((await stored()).schedules).toEqual(expected);
  });
});

describe('Plan: a failed generation (NFR-04)', () => {
  it('leaves every schedule unchanged, sets error and notifies', async () => {
    const before = {
      tasks: [task('a')],
      windows: [availabilityWindow('w-1', DATE, '09:00', '12:00')],
      schedules: [schedule(DATE)],
    };
    const { plan, storage, notifications, stored, held } = await loadedPlan(before);
    storage.failWrites = true;

    expect(await plan.generate(DATE)).toEqual({ status: 'failed' });

    expect(plan.getSnapshot().error?.message).toMatch(/schedule could not be saved/);
    expect(held()).toEqual(before);
    expect(await stored()).toEqual(before);
    expect(notifications.count).toBe(1);
  });
});
