import { describe, expect, it } from 'vitest';
import { PersistenceError } from '../errors';
import { describePlanStorageContract, task } from '../planStorageContract';
import { InMemoryPlanStorage } from './InMemoryPlanStorage';

describePlanStorageContract('InMemoryPlanStorage', () => {
  const storage = new InMemoryPlanStorage();
  return {
    storage,
    // Memory has no connection to reopen: the same instance holds the records.
    reopen: () => storage,
    breakStorage() {
      storage.failReads = true;
      storage.failWrites = true;
    },
  };
});

describe('InMemoryPlanStorage', () => {
  const stored = task('a', '2026-12-01T09:00:00.000Z');
  const added = task('b', '2026-12-02T09:00:00.000Z');

  it('starts with the records it is given', async () => {
    const storage = new InMemoryPlanStorage({
      tasks: [stored],
      windows: [{ id: 'w', date: '2026-12-03', startTime: '09:00', endTime: '10:00' }],
      schedules: [
        { date: '2026-12-03', generatedAt: '2026-12-03T08:00:00.000Z', scheduledTasks: [] },
      ],
    });

    const read = await storage.transaction(
      async ({ tasks, windows, schedules }) => [
        await tasks.getAll(),
        await windows.getByDate('2026-12-03'),
        await schedules.getAll(),
      ],
      'read',
    );

    expect(read.map((records) => records.length)).toEqual([1, 1, 1]);
  });

  it('fails reads on demand, while writes still succeed', async () => {
    const storage = new InMemoryPlanStorage({ tasks: [stored], failReads: true });

    await expect(storage.transaction(({ tasks }) => tasks.getAll())).rejects.toBeInstanceOf(
      PersistenceError,
    );
    await storage.transaction(({ tasks }) => tasks.put(added));

    storage.failReads = false;
    expect(await storage.transaction(({ tasks }) => tasks.getAll())).toEqual([stored, added]);
  });

  it('fails writes on demand, storing nothing, while reads still succeed', async () => {
    const storage = new InMemoryPlanStorage({ tasks: [stored] });
    storage.failWrites = true;

    await expect(
      storage.transaction(async ({ tasks }) => {
        await tasks.delete('a');
        await tasks.put(added);
      }),
    ).rejects.toBeInstanceOf(PersistenceError);

    expect(await storage.transaction(({ tasks }) => tasks.getAll())).toEqual([stored]);
    storage.failWrites = false;
    await storage.transaction(({ tasks }) => tasks.put(added));
    expect(await storage.transaction(({ tasks }) => tasks.getAll())).toEqual([stored, added]);
  });
});
