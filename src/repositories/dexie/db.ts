import Dexie, { type EntityTable } from 'dexie';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { TaskRecord } from '@/domain/models/task';

export const DATABASE_NAME = 'SmartTaskManagerDB';

/**
 * The IndexedDB database (ADR-0002). Version 1 declares all three object
 * stores with ADR-0002's indexes; only `createdAt` and `date` are queried
 * (docs/implementation.md §2.25).
 */
export class SmartTaskManagerDb extends Dexie {
  tasks!: EntityTable<TaskRecord, 'id'>;
  availabilityWindows!: EntityTable<AvailabilityWindowRecord, 'id'>;
  dailySchedules!: EntityTable<DailyScheduleRecord, 'date'>;

  constructor(name: string = DATABASE_NAME) {
    super(name);
    this.version(1).stores({
      tasks: 'id, isCompleted, importance, deadline, createdAt',
      availabilityWindows: 'id, date',
      dailySchedules: 'date',
    });
  }
}
