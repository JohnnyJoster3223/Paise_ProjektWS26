import 'fake-indexeddb/auto';
import { afterEach } from 'vitest';
import { describePlanStorageContract } from '../planStorageContract';
import { SmartTaskManagerDb } from './db';
import { DexiePlanStorage } from './DexiePlanStorage';

let databaseCount = 0;
const openDatabases: SmartTaskManagerDb[] = [];

function connect(name: string): SmartTaskManagerDb {
  const db = new SmartTaskManagerDb(name);
  openDatabases.push(db);
  return db;
}

afterEach(async () => {
  for (const db of openDatabases.splice(0)) {
    db.close();
    await db.delete();
  }
});

describePlanStorageContract('DexiePlanStorage', () => {
  // Each test gets its own database; `reopen()` opens a fresh connection to it.
  const name = `plan-storage-test-db-${++databaseCount}`;
  const db = connect(name);
  return {
    storage: new DexiePlanStorage(db),
    reopen: () => new DexiePlanStorage(connect(name)),
    breakStorage: () => db.close(),
  };
});
