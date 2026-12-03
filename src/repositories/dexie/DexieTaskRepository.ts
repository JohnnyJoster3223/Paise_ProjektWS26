import type { TaskRecord } from '@/domain/models/task';
import { PersistenceError } from '../errors';
import type { TaskRepository } from '../interfaces';
import type { SmartTaskManagerDb } from './db';

/** Task repository backed by IndexedDB through Dexie. */
export class DexieTaskRepository implements TaskRepository {
  private readonly db: SmartTaskManagerDb;

  constructor(db: SmartTaskManagerDb) {
    this.db = db;
  }

  getAll(): Promise<TaskRecord[]> {
    return translateErrors('read tasks', () => this.db.tasks.orderBy('createdAt').toArray());
  }

  async save(task: TaskRecord): Promise<void> {
    await translateErrors('save the task', () => this.db.tasks.put(task));
  }

  async delete(id: string): Promise<void> {
    await translateErrors('delete the task', () => this.db.tasks.delete(id));
  }
}

/** Runs a storage operation and turns any exception into a `PersistenceError`. */
async function translateErrors<T>(action: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (cause) {
    throw new PersistenceError(`Could not ${action}.`, { cause });
  }
}
