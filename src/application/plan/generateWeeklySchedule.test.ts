import { describe, expect, it } from 'vitest';
import { InMemoryPlanStorage } from '@/repositories/memory/InMemoryPlanStorage';
import { availabilityWindow, loadedPlanOver, schedule, task } from './planTestKit';

function seededStorage() {
  return new InMemoryPlanStorage({
    tasks: [
      task('first', { importance: 'HIGH' }),
      task('overflow'),
      task('completed', { isCompleted: true }),
    ],
    windows: [
      availabilityWindow('this-week', '2026-12-04', '10:00', '11:00'),
      availabilityWindow('next-week', '2026-12-08', '10:00', '11:00'),
    ],
    schedules: [
      schedule('2026-12-02', ['first', '10:00', '11:00']),
      schedule('2026-12-08', ['first', '10:00', '11:00']),
      schedule('2026-12-09', ['overflow', '10:00', '11:00']),
    ],
  });
}

describe('generateWeeklySchedule', () => {
  it('redistributes open tasks across weeks and preserves prior dates', async () => {
    const { plan, stored } = await loadedPlanOver(seededStorage());

    expect(await plan.generateWeeklySchedule()).toEqual({ status: 'generated' });
    const datesAndTasks = (await stored()).schedules.map(({ date, scheduledTasks }) => [
      date,
      scheduledTasks.map(({ taskId }) => taskId),
    ]);
    expect(datesAndTasks).toEqual([
      ['2026-12-02', ['first']],
      ['2026-12-04', ['first']],
      ['2026-12-08', ['overflow']],
      ['2026-12-09', []],
    ]);
  });

  it('preserves stored and displayed schedules when saving fails', async () => {
    const storage = seededStorage();
    const { plan, stored, held } = await loadedPlanOver(storage);
    const before = await stored();

    storage.failWrites = true;
    expect(await plan.generateWeeklySchedule()).toEqual({ status: 'failed' });
    expect(await stored()).toEqual(before);
    expect(held()).toEqual(before);
  });
});
