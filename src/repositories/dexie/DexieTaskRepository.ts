import type { TaskRecord } from '@/domain/models/task';
import type { TaskRepository } from '../interfaces';
import type { SmartTaskManagerDb } from './db';
import { translateErrors } from './translateErrors';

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
