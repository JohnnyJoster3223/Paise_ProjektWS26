import type { TaskRecord } from '@/domain/models/task';
import { PersistenceError } from '../errors';
import type { TaskRepository } from '../interfaces';

export interface InMemoryTaskRepositoryOptions {
  /** Records the repository starts with. */
  tasks?: TaskRecord[];
  /** Reject every read with a `PersistenceError`. */
  failReads?: boolean;
  /** Reject every write with a `PersistenceError`, leaving the stored records untouched. */
  failWrites?: boolean;
}

/**
 * Task repository held in memory, for tests. Records are copied on the way in
 * and out, like real storage. `failReads` / `failWrites` can be switched at any
 * time to simulate storage failures (NFR-04).
 */
export class InMemoryTaskRepository implements TaskRepository {
  failReads: boolean;
  failWrites: boolean;
  private readonly tasks = new Map<string, TaskRecord>();

  constructor(options: InMemoryTaskRepositoryOptions = {}) {
    this.failReads = options.failReads ?? false;
    this.failWrites = options.failWrites ?? false;
    for (const task of options.tasks ?? []) {
      this.tasks.set(task.id, structuredClone(task));
    }
  }

  async getAll(): Promise<TaskRecord[]> {
    if (this.failReads) {
      throw new PersistenceError('Simulated read failure.');
    }
    return [...this.tasks.values()]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((task) => structuredClone(task));
  }

  async save(task: TaskRecord): Promise<void> {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    this.tasks.set(task.id, structuredClone(task));
  }

  async delete(id: string): Promise<void> {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    this.tasks.delete(id);
  }
}
