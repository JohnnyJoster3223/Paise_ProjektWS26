import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { PersistenceError } from '../errors';
import { SmartTaskManagerDb } from './db';
import { DexieAvailabilityWindowRepository } from './DexieAvailabilityWindowRepository';
import { DexieDailyScheduleRepository } from './DexieDailyScheduleRepository';

function storedWindow(
  id: string,
  date: string,
  startTime: string,
  endTime: string,
): AvailabilityWindowRecord {
  return { id, date, startTime, endTime };
}

function storedSchedule(
  date: string,
  ...blocks: [taskId: string, startTime: string, endTime: string][]
): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-03T08:00:00.000Z',
    scheduledTasks: blocks.map(([taskId, startTime, endTime]) => ({ taskId, startTime, endTime })),
  };
}

let databaseCount = 0;
const openDatabases: SmartTaskManagerDb[] = [];

/** Each test gets its own database; `connect()` opens a fresh connection to it. */
function freshDatabase() {
  const name = `windows-test-db-${++databaseCount}`;
  return {
    connect() {
      const db = new SmartTaskManagerDb(name);
      openDatabases.push(db);
      return db;
    },
  };
}

afterEach(async () => {
  for (const db of openDatabases.splice(0)) {
    db.close();
    await db.delete();
  }
});

describe('DexieAvailabilityWindowRepository', () => {
  it('removes a window together with the schedule its rule rewrites, as read back through a fresh connection', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const morning = storedWindow('morning', '2026-12-03', '09:00', '12:00');
    const afternoon = storedWindow('afternoon', '2026-12-03', '14:00', '16:00');
    const windows = new DexieAvailabilityWindowRepository(first);
    await windows.save(morning);
    await windows.save(afternoon);
    await new DexieDailyScheduleRepository(first).save(
      storedSchedule('2026-12-03', ['a', '09:00', '10:00'], ['b', '14:00', '14:30']),
    );
    const updated = storedSchedule('2026-12-03', ['b', '14:00', '14:30']);

    const written = await windows.delete('morning', (schedule, remaining) => {
      // The rule receives the date's stored schedule and remaining windows.
      expect(schedule?.scheduledTasks).toHaveLength(2);
      expect(remaining).toEqual([afternoon]);
      return [updated];
    });
    expect(written).toEqual([updated]);
    first.close();

    const reopened = database.connect();
    expect(await new DexieAvailabilityWindowRepository(reopened).getByDate('2026-12-03')).toEqual([
      afternoon,
    ]);
    expect(await new DexieDailyScheduleRepository(reopened).getByDate('2026-12-03')).toEqual(
      updated,
    );
  });

  it('keeps the window and the schedule when the removal fails midway', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const morning = storedWindow('morning', '2026-12-03', '09:00', '12:00');
    const schedule = storedSchedule('2026-12-03', ['a', '09:00', '10:00']);
    await new DexieAvailabilityWindowRepository(first).save(morning);
    await new DexieDailyScheduleRepository(first).save(schedule);
    // IndexedDB rejects a schedule without its `date` key, which aborts the transaction.
    const unstorable = { scheduledTasks: [] } as unknown as DailyScheduleRecord;

    await expect(
      new DexieAvailabilityWindowRepository(first).delete('morning', () => [unstorable]),
    ).rejects.toBeInstanceOf(PersistenceError);
    first.close();

    const reopened = database.connect();
    expect(await new DexieAvailabilityWindowRepository(reopened).getByDate('2026-12-03')).toEqual([
      morning,
    ]);
    expect(await new DexieDailyScheduleRepository(reopened).getByDate('2026-12-03')).toEqual(
      schedule,
    );
  });

  it('keeps saved windows across a fresh database connection', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const saved = storedWindow('a', '2026-12-03', '09:00', '12:00');
    await new DexieAvailabilityWindowRepository(first).save(saved);
    first.close();

    const reopened = new DexieAvailabilityWindowRepository(database.connect());

    expect(await reopened.getByDate('2026-12-03')).toEqual([saved]);
  });

  it('returns only the windows of the asked date, earliest start first', async () => {
    const repository = new DexieAvailabilityWindowRepository(freshDatabase().connect());
    const afternoon = storedWindow('a', '2026-12-03', '14:00', '16:00');
    const morning = storedWindow('b', '2026-12-03', '08:00', '10:00');
    await repository.save(afternoon);
    await repository.save(storedWindow('c', '2026-12-04', '07:00', '08:00'));
    await repository.save(morning);

    expect(await repository.getByDate('2026-12-03')).toEqual([morning, afternoon]);
    expect(await repository.getByDate('2026-12-05')).toEqual([]);
  });

  it('deletes a window by id, ignoring an unknown id', async () => {
    const repository = new DexieAvailabilityWindowRepository(freshDatabase().connect());
    const kept = storedWindow('a', '2026-12-03', '09:00', '10:00');
    await repository.save(kept);
    await repository.save(storedWindow('b', '2026-12-03', '11:00', '12:00'));

    await repository.delete('b');
    await repository.delete('missing');

    expect(await repository.getByDate('2026-12-03')).toEqual([kept]);
  });

  it('reports storage failures as a PersistenceError', async () => {
    const db = freshDatabase().connect();
    const repository = new DexieAvailabilityWindowRepository(db);
    db.close();

    await expect(
      repository.save(storedWindow('a', '2026-12-03', '09:00', '10:00')),
    ).rejects.toBeInstanceOf(PersistenceError);
    await expect(repository.delete('a')).rejects.toBeInstanceOf(PersistenceError);
    await expect(repository.getByDate('2026-12-03')).rejects.toBeInstanceOf(PersistenceError);
  });
});
