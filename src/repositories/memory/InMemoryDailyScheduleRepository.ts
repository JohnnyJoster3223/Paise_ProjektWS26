import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { PersistenceError } from '../errors';
import type { DailyScheduleRepository, ScheduleUpdate } from '../interfaces';

export interface InMemoryDailyScheduleRepositoryOptions {
  /** Records the repository starts with. */
  schedules?: DailyScheduleRecord[];
  /** Reject every read with a `PersistenceError`. */
  failReads?: boolean;
  /** Reject only `getFromDate` with a `PersistenceError`, so a date's own schedule still reads. */
  failReadsFromDate?: boolean;
  /** Reject every write with a `PersistenceError`, leaving the stored records untouched. */
  failWrites?: boolean;
}

/**
 * Daily schedule repository held in memory, for tests. Records are copied on
 * the way in and out, like real storage. `failReads` / `failReadsFromDate` / `failWrites` can be
 * switched at any time to simulate storage failures (NFR-04).
 */
export class InMemoryDailyScheduleRepository implements DailyScheduleRepository {
  failReads: boolean;
  failReadsFromDate: boolean;
  failWrites: boolean;
  private readonly schedules = new Map<string, DailyScheduleRecord>();

  constructor(options: InMemoryDailyScheduleRepositoryOptions = {}) {
    this.failReads = options.failReads ?? false;
    this.failReadsFromDate = options.failReadsFromDate ?? false;
    this.failWrites = options.failWrites ?? false;
    for (const schedule of options.schedules ?? []) {
      this.schedules.set(schedule.date, structuredClone(schedule));
    }
  }

  async getByDate(date: string): Promise<DailyScheduleRecord | undefined> {
    if (this.failReads) {
      throw new PersistenceError('Simulated read failure.');
    }
    const schedule = this.schedules.get(date);
    return schedule === undefined ? undefined : structuredClone(schedule);
  }

  async getFromDate(date: string): Promise<DailyScheduleRecord[]> {
    if (this.failReads || this.failReadsFromDate) {
      throw new PersistenceError('Simulated read failure.');
    }
    // `YYYY-MM-DD` strings sort like the dates they name.
    return [...this.schedules.values()]
      .filter((schedule) => schedule.date >= date)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((schedule) => structuredClone(schedule));
  }

  async save(schedule: DailyScheduleRecord): Promise<void> {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    this.schedules.set(schedule.date, structuredClone(schedule));
  }

  /**
   * Mirrors a storage transaction for the task and window repositories: reads
   * the stored schedules, applies `update`, then runs `change` and stores the
   * updated schedules. When storage fails, neither is applied (ADR-0002,
   * Decision 7).
   */
  writeWithChange(change: () => void, update?: ScheduleUpdate): DailyScheduleRecord[] {
    if (update !== undefined && this.failReads) {
      throw new PersistenceError('Simulated read failure.');
    }
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    const stored = [...this.schedules.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((schedule) => structuredClone(schedule));
    const updated = update === undefined ? [] : update(stored);
    change();
    for (const schedule of updated) {
      this.schedules.set(schedule.date, structuredClone(schedule));
    }
    return updated;
  }
}
