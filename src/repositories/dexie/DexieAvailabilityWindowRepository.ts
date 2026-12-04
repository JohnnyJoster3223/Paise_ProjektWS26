import { compareWindowsByStart } from '@/domain/availability/compareWindowsByStart';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { AvailabilityWindowRepository, WindowRemovalUpdate } from '../interfaces';
import type { SmartTaskManagerDb } from './db';
import { translateErrors } from './translateErrors';
import { writeWithSchedules } from './writeWithSchedules';

/** Availability window repository backed by IndexedDB through Dexie. */
export class DexieAvailabilityWindowRepository implements AvailabilityWindowRepository {
  private readonly db: SmartTaskManagerDb;

  constructor(db: SmartTaskManagerDb) {
    this.db = db;
  }

  async getByDate(date: string): Promise<AvailabilityWindowRecord[]> {
    const windows = await translateErrors('read the availability windows', () =>
      this.db.availabilityWindows.where('date').equals(date).toArray(),
    );
    return windows.sort(compareWindowsByStart);
  }

  async save(availabilityWindow: AvailabilityWindowRecord): Promise<void> {
    await translateErrors('save the availability window', () =>
      this.db.availabilityWindows.put(availabilityWindow),
    );
  }

  delete(id: string, updateSchedules?: WindowRemovalUpdate): Promise<DailyScheduleRecord[]> {
    return translateErrors('delete the availability window', () =>
      writeWithSchedules(
        this.db,
        this.db.availabilityWindows,
        () => this.db.availabilityWindows.delete(id),
        async () => {
          const removed = await this.db.availabilityWindows.get(id);
          if (removed === undefined || updateSchedules === undefined) return [];
          const sameDate = await this.db.availabilityWindows
            .where('date')
            .equals(removed.date)
            .toArray();
          return updateSchedules(
            await this.db.dailySchedules.get(removed.date),
            sameDate.filter((window) => window.id !== id).sort(compareWindowsByStart),
          );
        },
      ),
    );
  }
}
