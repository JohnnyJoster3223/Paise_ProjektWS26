import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import { PersistenceError } from '../errors';
import type { ScheduleUpdate, TaskRepository } from '../interfaces';
import { InMemoryDailyScheduleRepository } from './InMemoryDailyScheduleRepository';

export interface InMemoryTaskRepositoryOptions {
  /** Records the repository starts with. */
  tasks?: TaskRecord[];
  /** Reject every read with a `PersistenceError`. */
  failReads?: boolean;
  /** Reject every write with a `PersistenceError`, leaving the stored records untouched. */
  failWrites?: boolean;
  /**
   * The schedules a write's consistency rule reads and rewrites, in the same
   * simulated transaction; defaults to an empty store of its own.
   */
  scheduleRepository?: InMemoryDailyScheduleRepository;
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
  private readonly scheduleRepository: InMemoryDailyScheduleRepository;

  constructor(options: InMemoryTaskRepositoryOptions = {}) {
    this.failReads = options.failReads ?? false;
    this.failWrites = options.failWrites ?? false;
    this.scheduleRepository = options.scheduleRepository ?? new InMemoryDailyScheduleRepository();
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

  async save(task: TaskRecord, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]> {
    return this.write(() => this.tasks.set(task.id, structuredClone(task)), updateSchedules);
  }

  async delete(id: string, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]> {
    return this.write(() => this.tasks.delete(id), updateSchedules);
  }

  private write(change: () => void, updateSchedules?: ScheduleUpdate): DailyScheduleRecord[] {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    return this.scheduleRepository.writeWithChange(change, updateSchedules);
  }
}
