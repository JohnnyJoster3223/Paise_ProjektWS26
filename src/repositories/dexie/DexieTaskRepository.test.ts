import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { TaskRecord } from '@/domain/models/task';
import { PersistenceError } from '../errors';
import { SmartTaskManagerDb } from './db';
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
