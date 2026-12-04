import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { SmartTaskManagerDb } from '@/repositories/dexie/db';
import { DexiePlanStorage } from '@/repositories/dexie/DexiePlanStorage';
import {
  availabilityWindow,
  checkedSchedule,
  loadedPlanOver,
  readStored,
  task,
} from './planTestKit';

const DATE = '2026-12-05';
let db: SmartTaskManagerDb | undefined;

afterEach(async () => {
  db?.close();
  await db?.delete();
  db = undefined;
});

describe('Plan on Dexie over fake-indexeddb', () => {
  it('leaves no allocation of a task deleted while a schedule is generated', async () => {
    db = new SmartTaskManagerDb('plan-on-dexie-test-db');
    const storage = new DexiePlanStorage(db);
    await storage.transaction(async ({ tasks, windows }) => {
      await tasks.put(task('a'));
      await tasks.put(task('b'));
      await windows.put(availabilityWindow('w-1', DATE, '09:00', '17:00'));
    });
    const { plan, held } = await loadedPlanOver(storage);

    // The delete starts first, while the held records still hold `a`.
    const outcomes = await Promise.all([plan.deleteTask('a'), plan.generate(DATE)]);

    expect(outcomes).toEqual([{ status: 'deleted' }, { status: 'generated' }]);
    const placedIn = (schedules: readonly DailyScheduleRecord[]) =>
      schedules.flatMap(({ scheduledTasks }) => scheduledTasks.map(({ taskId }) => taskId));
    expect(placedIn((await readStored(storage)).schedules)).toEqual(['b']);
    expect(placedIn(held().schedules)).toEqual(['b']);
    checkedSchedule(await readStored(storage), DATE);
  });
});
