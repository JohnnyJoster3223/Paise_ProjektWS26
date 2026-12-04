import type { Table } from 'dexie';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import type { SmartTaskManagerDb } from './db';

/**
 * Runs a task or window change in one read-write transaction with the daily
 * schedules it rewrites (ADR-0002, Decision 7): `findUpdatedSchedules` reads
 * inside the transaction and applies the Domain Core rule, so nothing can
 * change the schedules in between. When any step fails, nothing is stored.
 */
export function writeWithSchedules(
  db: SmartTaskManagerDb,
  table: Table,
  change: () => Promise<unknown>,
  findUpdatedSchedules: () => Promise<DailyScheduleRecord[]>,
): Promise<DailyScheduleRecord[]> {
  return db.transaction('rw', table, db.dailySchedules, async () => {
    const updated = await findUpdatedSchedules();
    await change();
    await db.dailySchedules.bulkPut(updated);
    return updated;
  });
}
