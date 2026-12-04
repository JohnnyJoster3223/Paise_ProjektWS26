import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';
import type { ScheduleUpdate, TaskRepository } from '../interfaces';
import type { SmartTaskManagerDb } from './db';
import { translateErrors } from './translateErrors';
import { writeWithSchedules } from './writeWithSchedules';

/** Task repository backed by IndexedDB through Dexie. */
export class DexieTaskRepository implements TaskRepository {
  private readonly db: SmartTaskManagerDb;

  constructor(db: SmartTaskManagerDb) {
    this.db = db;
  }

  getAll(): Promise<TaskRecord[]> {
    return translateErrors('read tasks', () => this.db.tasks.orderBy('createdAt').toArray());
  }

  save(task: TaskRecord, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]> {
    return translateErrors('save the task', () =>
      writeWithSchedules(
        this.db,
        this.db.tasks,
        () => this.db.tasks.put(task),
        () => this.findUpdatedSchedules(updateSchedules),
      ),
    );
  }

  delete(id: string, updateSchedules?: ScheduleUpdate): Promise<DailyScheduleRecord[]> {
    return translateErrors('delete the task', () =>
      writeWithSchedules(
        this.db,
        this.db.tasks,
        () => this.db.tasks.delete(id),
        () => this.findUpdatedSchedules(updateSchedules),
      ),
    );
  }

  private async findUpdatedSchedules(
    updateSchedules: ScheduleUpdate | undefined,
  ): Promise<DailyScheduleRecord[]> {
    // A change without a rule (creating, completing) reads no schedule.
    return updateSchedules === undefined
      ? []
      : updateSchedules(await this.db.dailySchedules.toArray());
  }
}
