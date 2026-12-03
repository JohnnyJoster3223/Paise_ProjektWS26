import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { PersistenceError } from '../errors';
import { SmartTaskManagerDb } from './db';
import { DexieDailyScheduleRepository } from './DexieDailyScheduleRepository';

function storedSchedule(date: string, ...taskIds: string[]): DailyScheduleRecord {
  return {
    date,
    generatedAt: '2026-12-03T09:00:00.000Z',
    scheduledTasks: taskIds.map((taskId, index) => ({
      taskId,
      startTime: `0${9 + index}:00`,
      endTime: `0${9 + index}:30`,
    })),
  };
}

let databaseCount = 0;
const openDatabases: SmartTaskManagerDb[] = [];

/** Each test gets its own database; `connect()` opens a fresh connection to it. */
function freshDatabase() {
  const name = `schedules-test-db-${++databaseCount}`;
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

describe('DexieDailyScheduleRepository', () => {
  it('keeps a saved schedule across a fresh database connection', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const saved = storedSchedule('2026-12-03', 'a', 'b');
    await new DexieDailyScheduleRepository(first).save(saved);
    first.close();

    const reopened = new DexieDailyScheduleRepository(database.connect());

    expect(await reopened.getByDate('2026-12-03')).toEqual(saved);
  });

  it('has no schedule for a date that was never generated', async () => {
    const repository = new DexieDailyScheduleRepository(freshDatabase().connect());
    await repository.save(storedSchedule('2026-12-03', 'a'));

    expect(await repository.getByDate('2026-12-04')).toBeUndefined();
  });

  it('keeps one record per date: saving again replaces the whole schedule', async () => {
    const repository = new DexieDailyScheduleRepository(freshDatabase().connect());
    const otherDate = storedSchedule('2026-12-04', 'x');
    await repository.save(storedSchedule('2026-12-03', 'a', 'b', 'c'));
    await repository.save(otherDate);
    const replacement = storedSchedule('2026-12-03', 'd');

    await repository.save(replacement);

    expect(await repository.getByDate('2026-12-03')).toEqual(replacement);
    expect(await repository.getByDate('2026-12-04')).toEqual(otherDate);
  });

  it('reads the schedules from a date onward, the start date included, earliest first', async () => {
    const repository = new DexieDailyScheduleRepository(freshDatabase().connect());
    const dayBefore = storedSchedule('2026-12-02', 'a');
    const start = storedSchedule('2026-12-03', 'b');
    const later = storedSchedule('2026-12-10', 'c');
    const nextYear = storedSchedule('2027-01-05', 'd');
    for (const schedule of [nextYear, dayBefore, later, start]) await repository.save(schedule);

    expect(await repository.getFromDate('2026-12-03')).toEqual([start, later, nextYear]);
    expect(await repository.getFromDate('2027-01-06')).toEqual([]);
  });

  it('reports storage failures as a PersistenceError', async () => {
    const db = freshDatabase().connect();
    const repository = new DexieDailyScheduleRepository(db);
    db.close();

    await expect(repository.save(storedSchedule('2026-12-03', 'a'))).rejects.toBeInstanceOf(
      PersistenceError,
    );
    await expect(repository.getByDate('2026-12-03')).rejects.toBeInstanceOf(PersistenceError);
    await expect(repository.getFromDate('2026-12-03')).rejects.toBeInstanceOf(PersistenceError);
  });
});
