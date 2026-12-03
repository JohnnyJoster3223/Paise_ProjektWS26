import { compareWindowsByStart } from '@/domain/availability/compareWindowsByStart';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { AvailabilityWindowRepository } from '../interfaces';
import type { SmartTaskManagerDb } from './db';
import { translateErrors } from './translateErrors';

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

  async delete(id: string): Promise<void> {
    await translateErrors('delete the availability window', () =>
      this.db.availabilityWindows.delete(id),
    );
  }
}
