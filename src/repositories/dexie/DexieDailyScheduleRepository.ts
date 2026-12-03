import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { DailyScheduleRepository } from '../interfaces';
import type { SmartTaskManagerDb } from './db';
import { translateErrors } from './translateErrors';

/** Daily schedule repository backed by IndexedDB through Dexie. */
export class DexieDailyScheduleRepository implements DailyScheduleRepository {
  private readonly db: SmartTaskManagerDb;

  constructor(db: SmartTaskManagerDb) {
    this.db = db;
  }

  async getByDate(date: string): Promise<DailyScheduleRecord | undefined> {
    return translateErrors('read the daily schedule', () => this.db.dailySchedules.get(date));
  }

  async save(schedule: DailyScheduleRecord): Promise<void> {
    // `date` is the primary key, so `put` replaces the date's record in one write.
    await translateErrors('save the daily schedule', () => this.db.dailySchedules.put(schedule));
  }
}
