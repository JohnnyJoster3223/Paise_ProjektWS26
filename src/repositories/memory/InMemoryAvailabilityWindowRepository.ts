import { compareWindowsByStart } from '@/domain/availability/compareWindowsByStart';
import type { AvailabilityWindowRecord } from '@/domain/models/availabilityWindow';
import type { DailyScheduleRecord } from '@/domain/models/dailySchedule';
import { PersistenceError } from '../errors';
import type { AvailabilityWindowRepository, WindowRemovalUpdate } from '../interfaces';
import { InMemoryDailyScheduleRepository } from './InMemoryDailyScheduleRepository';

export interface InMemoryAvailabilityWindowRepositoryOptions {
  /** Records the repository starts with. */
  windows?: AvailabilityWindowRecord[];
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
 * Availability window repository held in memory, for tests. Records are copied
 * on the way in and out, like real storage. `failReads` / `failWrites` can be
 * switched at any time to simulate storage failures (NFR-04).
 */
export class InMemoryAvailabilityWindowRepository implements AvailabilityWindowRepository {
  failReads: boolean;
  failWrites: boolean;
  private readonly windows = new Map<string, AvailabilityWindowRecord>();
  private readonly scheduleRepository: InMemoryDailyScheduleRepository;

  constructor(options: InMemoryAvailabilityWindowRepositoryOptions = {}) {
    this.failReads = options.failReads ?? false;
    this.failWrites = options.failWrites ?? false;
    this.scheduleRepository = options.scheduleRepository ?? new InMemoryDailyScheduleRepository();
    for (const availabilityWindow of options.windows ?? []) {
      this.windows.set(availabilityWindow.id, structuredClone(availabilityWindow));
    }
  }

  async getByDate(date: string): Promise<AvailabilityWindowRecord[]> {
    if (this.failReads) {
      throw new PersistenceError('Simulated read failure.');
    }
    return [...this.windows.values()]
      .filter((availabilityWindow) => availabilityWindow.date === date)
      .sort(compareWindowsByStart)
      .map((availabilityWindow) => structuredClone(availabilityWindow));
  }

  async save(availabilityWindow: AvailabilityWindowRecord): Promise<void> {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    this.windows.set(availabilityWindow.id, structuredClone(availabilityWindow));
  }

  async delete(id: string, updateSchedules?: WindowRemovalUpdate): Promise<DailyScheduleRecord[]> {
    if (this.failWrites) {
      throw new PersistenceError('Simulated write failure.');
    }
    const removed = this.windows.get(id);
    const change = () => this.windows.delete(id);
    if (removed === undefined || updateSchedules === undefined) {
      return this.scheduleRepository.writeWithChange(change);
    }
    const remaining = [...this.windows.values()]
      .filter((window) => window.date === removed.date && window.id !== id)
      .sort(compareWindowsByStart)
      .map((window) => structuredClone(window));
    return this.scheduleRepository.writeWithChange(change, (schedules) =>
      updateSchedules(
        schedules.find((schedule) => schedule.date === removed.date),
        remaining,
      ),
    );
  }
}
