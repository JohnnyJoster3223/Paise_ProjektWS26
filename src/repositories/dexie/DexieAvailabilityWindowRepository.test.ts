import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import { PersistenceError } from '../errors';
import { SmartTaskManagerDb } from './db';
import { DexieAvailabilityWindowRepository } from './DexieAvailabilityWindowRepository';

function storedWindow(
  id: string,
  date: string,
  startTime: string,
  endTime: string,
): AvailabilityWindowRecord {
  return { id, date, startTime, endTime };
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
