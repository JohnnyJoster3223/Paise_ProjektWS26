import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { PersistenceError } from '../errors';
import { SmartTaskManagerDb } from './db';
import { DexieDailyScheduleRepository } from './DexieDailyScheduleRepository';
import { DexieTaskRepository } from './DexieTaskRepository';

function task(id: string, createdAt: string, extra: Partial<TaskRecord> = {}): TaskRecord {
  return {
    id,
    title: `Task ${id}`,
    durationMinutes: 30,
    isCompleted: false,
    createdAt,
    updatedAt: createdAt,
    ...extra,
  };
}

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

/** A schedule IndexedDB rejects (it has no `date` key), to make a transaction fail midway. */
const unstorableSchedule = { scheduledTasks: [] } as unknown as DailyScheduleRecord;

let databaseCount = 0;
const openDatabases: SmartTaskManagerDb[] = [];

/** Each test gets its own database; `connect()` opens a fresh connection to it. */
function freshDatabase() {
  const name = `test-db-${++databaseCount}`;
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

describe('DexieTaskRepository', () => {
  it('keeps saved tasks across a fresh database connection', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const saved = task('a', '2026-12-03T09:00:00.000Z', { description: 'Details' });
    await new DexieTaskRepository(first).save(saved);
    first.close();

    const reopened = new DexieTaskRepository(database.connect());

    expect(await reopened.getAll()).toEqual([saved]);
  });

  it('returns tasks oldest first', async () => {
    const repository = new DexieTaskRepository(freshDatabase().connect());
    const newer = task('a', '2026-12-03T10:00:00.000Z');
    const older = task('b', '2026-12-01T10:00:00.000Z');
    await repository.save(newer);
    await repository.save(older);

    expect(await repository.getAll()).toEqual([older, newer]);
  });

  it('replaces a task saved again under the same id', async () => {
    const repository = new DexieTaskRepository(freshDatabase().connect());
    await repository.save(task('a', '2026-12-03T09:00:00.000Z'));
    await repository.save(task('a', '2026-12-03T09:00:00.000Z', { title: 'Renamed' }));

    expect((await repository.getAll()).map((t) => t.title)).toEqual(['Renamed']);
  });

  it('deletes a task by id, ignoring an unknown id', async () => {
    const repository = new DexieTaskRepository(freshDatabase().connect());
    const kept = task('a', '2026-12-03T09:00:00.000Z');
    await repository.save(kept);
    await repository.save(task('b', '2026-12-03T10:00:00.000Z'));

    await repository.delete('b');
    await repository.delete('missing');

    expect(await repository.getAll()).toEqual([kept]);
  });

  it('deletes a task together with the schedules its rule rewrites, as read back through a fresh connection', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const kept = task('a', '2026-12-03T09:00:00.000Z');
    const schedules = new DexieDailyScheduleRepository(first);
    await new DexieTaskRepository(first).save(kept);
    await new DexieTaskRepository(first).save(task('b', '2026-12-03T10:00:00.000Z'));
    await schedules.save(storedSchedule('2026-12-03', 'a', 'b'));
    await schedules.save(storedSchedule('2026-12-04', 'b'));
    const updated = [storedSchedule('2026-12-03', 'a'), storedSchedule('2026-12-04')];

    const written = await new DexieTaskRepository(first).delete('b', (stored) => {
      // The rule receives the stored schedules, read inside the transaction.
      expect(stored.map((schedule) => schedule.date)).toEqual(['2026-12-03', '2026-12-04']);
      return updated;
    });
    first.close();

    expect(written).toEqual(updated);

    const reopened = database.connect();
    expect(await new DexieTaskRepository(reopened).getAll()).toEqual([kept]);
    const reopenedSchedules = new DexieDailyScheduleRepository(reopened);
    expect(await reopenedSchedules.getByDate('2026-12-03')).toEqual(updated[0]);
    expect(await reopenedSchedules.getByDate('2026-12-04')).toEqual(updated[1]);
  });

  it('keeps the task and every schedule when the delete fails midway', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const stored = task('a', '2026-12-03T09:00:00.000Z');
    const schedule = storedSchedule('2026-12-03', 'a');
    await new DexieTaskRepository(first).save(stored);
    await new DexieDailyScheduleRepository(first).save(schedule);

    await expect(
      new DexieTaskRepository(first).delete('a', () => [
        storedSchedule('2026-12-03'),
        unstorableSchedule,
      ]),
    ).rejects.toBeInstanceOf(PersistenceError);
    first.close();

    const reopened = database.connect();
    expect(await new DexieTaskRepository(reopened).getAll()).toEqual([stored]);
    expect(await new DexieDailyScheduleRepository(reopened).getByDate('2026-12-03')).toEqual(
      schedule,
    );
  });

  it('saves a task together with the schedules its rule rewrites, or neither', async () => {
    const database = freshDatabase();
    const first = database.connect();
    const original = task('a', '2026-12-03T09:00:00.000Z');
    const schedule = storedSchedule('2026-12-03', 'a');
    await new DexieTaskRepository(first).save(original);
    await new DexieDailyScheduleRepository(first).save(schedule);
    const longer = { ...original, durationMinutes: 90 };

    await expect(
      new DexieTaskRepository(first).save(longer, () => [unstorableSchedule]),
    ).rejects.toBeInstanceOf(PersistenceError);
    expect(await new DexieTaskRepository(first).getAll()).toEqual([original]);

    await new DexieTaskRepository(first).save(longer, () => [storedSchedule('2026-12-03')]);
    first.close();

    const reopened = database.connect();
    expect(await new DexieTaskRepository(reopened).getAll()).toEqual([longer]);
    expect(await new DexieDailyScheduleRepository(reopened).getByDate('2026-12-03')).toEqual(
      storedSchedule('2026-12-03'),
    );
  });

  it('reports storage failures as a PersistenceError', async () => {
    const db = freshDatabase().connect();
    const repository = new DexieTaskRepository(db);
    db.close();

    await expect(repository.save(task('a', '2026-12-03T09:00:00.000Z'))).rejects.toBeInstanceOf(
      PersistenceError,
    );
    await expect(repository.delete('a')).rejects.toBeInstanceOf(PersistenceError);
    await expect(repository.getAll()).rejects.toBeInstanceOf(PersistenceError);
  });
});
